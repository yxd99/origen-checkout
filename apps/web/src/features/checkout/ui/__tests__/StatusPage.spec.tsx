import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { approvedTransaction, coffee, contact } from '../../../../../test/fixtures';
import { mockApi } from '../../../../../test/http';
import { renderApp } from '../../../../../test/render';
import { STATUS_POLL_INTERVAL_MS } from '../StatusPage';

type Reply = { status?: number; body?: unknown };

const transaction = approvedTransaction;
const path = `/estado/${transaction.id}`;
const item = { productId: coffee.id, variantId: transaction.variantId, quantity: 2 };
const checkout = { item, contact, transactionId: transaction.id, paymentAttemptKey: null };
const ACCESS_TOKEN = 'access-token-of-this-browser';
const purchases = {
  items: [
    {
      id: transaction.id,
      reference: transaction.reference,
      productName: transaction.productName,
      variantLabel: transaction.variantLabel,
      quantity: transaction.quantity,
      totalInCents: transaction.totalInCents,
      status: 'PENDING' as const,
      createdAt: transaction.createdAt,
      accessToken: ACCESS_TOKEN,
    },
  ],
};

const serve = (...replies: Reply[]) => {
  const calls = { transaction: 0, product: 0, tokens: [] as (string | null)[] };
  mockApi({
    [`GET /transactions/${transaction.id}`]: (request) => {
      calls.tokens.push(request.headers.get('X-Transaction-Token'));
      return replies[Math.min(calls.transaction++, replies.length - 1)]!;
    },
    [`GET /products/${coffee.id}`]: () => (calls.product++, { body: coffee }),
    'GET /checkout/config': () => ({
      body: { baseFeeInCents: 200_000, deliveryFeeInCents: 1_000_000 },
    }),
  });
  return calls;
};

const withStatus = (status: string) => ({ body: { ...transaction, status } });

describe('StatusPage', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('thanks the customer, shows the purchase and closes the checkout', async () => {
    serve({ body: transaction });
    const { store } = renderApp(path, { checkout, purchases });

    expect(
      await screen.findByRole('heading', { name: '¡Gracias por su compra!' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'El pago fue aprobado y su pedido ya tiene entrega asignada a Armenia, Quindío.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(transaction.reference)).toBeInTheDocument();
    expect(screen.getByText('Café Sierra Nevada · 250 g · En grano × 2')).toBeInTheDocument();
    expect(screen.getByText('VISA •••• 4242')).toBeInTheDocument();
    expect(screen.getByText(/64\.000/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al producto' })).toHaveAttribute(
      'href',
      `/productos/${coffee.id}`,
    );
    await waitFor(() =>
      expect(store.getState().checkout).toEqual({
        item: null,
        contact,
        transactionId: null,
        paymentAttemptKey: null,
      }),
    );
  });

  it('opens the fortune cookie with the phrase that belongs to this purchase', async () => {
    serve({ body: transaction });
    renderApp(path, { checkout, purchases });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Abrir su galleta de la fortuna' }));

    expect(screen.getByText(transaction.fortune!)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Abrir su galleta de la fortuna' }),
    ).not.toBeInTheDocument();
  });

  it('cracks the cookie open before leaving only the phrase', async () => {
    serve({ body: transaction });
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: () => ({ matches: false }),
    });
    renderApp(path, { checkout, purchases });
    const user = userEvent.setup();
    const cookie = await screen.findByRole('button', { name: 'Abrir su galleta de la fortuna' });

    fireEvent.animationEnd(cookie);
    expect(screen.queryByText(transaction.fortune!)).not.toBeInTheDocument();

    await user.click(cookie);

    expect(cookie).toBeDisabled();
    expect(screen.getByText(transaction.fortune!)).toBeInTheDocument();
    fireEvent.animationEnd(cookie);
    expect(
      screen.queryByRole('button', { name: 'Abrir su galleta de la fortuna' }),
    ).not.toBeInTheDocument();
    Reflect.deleteProperty(window, 'matchMedia');
  });

  it('skips the fortune cookie when the purchase has none', async () => {
    serve({ body: { ...transaction, fortune: null } });
    renderApp(path, { checkout, purchases });

    expect(
      await screen.findByRole('heading', { name: '¡Gracias por su compra!' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Abrir su galleta de la fortuna' }),
    ).not.toBeInTheDocument();
  });

  it('keeps checking a pending payment until it is final', async () => {
    jest.useFakeTimers({ doNotFake: ['queueMicrotask', 'nextTick', 'setImmediate'] });
    const calls = serve(withStatus('PENDING'), { body: transaction });
    renderApp(path, { checkout, purchases });

    expect(await screen.findByRole('heading', { name: 'Confirmando su pago' })).toBeInTheDocument();
    await act(() => jest.advanceTimersByTimeAsync(STATUS_POLL_INTERVAL_MS));

    expect(
      await screen.findByRole('heading', { name: '¡Gracias por su compra!' }),
    ).toBeInTheDocument();
    expect(calls.transaction).toBe(2);
  });

  it('lets the customer try another card after a declined payment', async () => {
    serve(withStatus('DECLINED'));
    const { store } = renderApp(path, { checkout, purchases });

    expect(await screen.findByRole('heading', { name: 'Pago rechazado' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Intentar con otra tarjeta' })).toHaveAttribute(
      'href',
      '/pago',
    );
    await waitFor(() =>
      expect(store.getState().checkout).toEqual({
        item,
        contact,
        transactionId: null,
        paymentAttemptKey: null,
      }),
    );
  });

  it('explains a gateway error and offers to try again', async () => {
    serve(withStatus('ERROR'));
    renderApp(path, { checkout, purchases });

    expect(
      await screen.findByRole('heading', { name: 'No pudimos procesar el pago' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Intentar de nuevo' })).toHaveAttribute(
      'href',
      '/pago',
    );
  });

  it('sends the customer to the product when the payment belongs to another checkout', async () => {
    serve(withStatus('VOIDED'));
    const { store } = renderApp(path, {
      checkout: { ...checkout, item: { ...item, variantId: 'other' }, transactionId: null },
      purchases,
    });

    expect(await screen.findByRole('heading', { name: 'Pago anulado' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Intentar de nuevo' })).toHaveAttribute(
      'href',
      `/productos/${coffee.id}`,
    );
    expect(store.getState().checkout.item).toEqual({ ...item, variantId: 'other' });
  });

  it('shows the product with fresh stock after the payment', async () => {
    const calls = serve({ body: transaction });
    const { router } = renderApp(`/productos/${coffee.id}`, { checkout, purchases });
    await screen.findByRole('heading', { name: coffee.name });

    await act(() => router.navigate(path));
    const user = userEvent.setup();
    await user.click(await screen.findByRole('link', { name: 'Volver al producto' }));

    expect(await screen.findByRole('heading', { name: coffee.name })).toBeInTheDocument();
    expect(calls.product).toBe(2);
  });

  it('tells the customer when the payment does not exist', async () => {
    serve({ status: 404, body: { code: 'TRANSACTION_NOT_FOUND', message: 'not found' } });
    renderApp(path, { purchases });

    expect(
      await screen.findByRole('heading', { name: 'No encontramos este pago' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a la tienda' })).toHaveAttribute('href', '/');
  });

  it('links to the rest of the purchases', async () => {
    serve({ body: transaction });
    renderApp(path, { checkout, purchases });

    expect(await screen.findByRole('link', { name: 'Ver mis compras' })).toHaveAttribute(
      'href',
      '/compras',
    );
  });

  it('does not reveal a payment made from another browser', () => {
    const calls = serve({ body: transaction });
    renderApp(path, { checkout });

    expect(screen.getByRole('heading', { name: 'No encontramos este pago' })).toBeInTheDocument();
    expect(calls.transaction).toBe(0);
  });

  it('proves to the API that this browser made the payment', async () => {
    const calls = serve({ body: transaction });
    renderApp(path, { checkout, purchases });

    await screen.findByRole('heading', { name: '¡Gracias por su compra!' });
    expect(calls.tokens).toEqual([ACCESS_TOKEN]);
  });

  it('retries when the payment could not be loaded', async () => {
    serve({ status: 503, body: { code: 'UNAVAILABLE', message: 'down' } }, { body: transaction });
    renderApp(path, { checkout, purchases });
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));

    expect(
      await screen.findByRole('heading', { name: '¡Gracias por su compra!' }),
    ).toBeInTheDocument();
  });
});
