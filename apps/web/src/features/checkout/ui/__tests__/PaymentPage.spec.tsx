import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { checkoutConfig, coffee, contact } from '../../../../../test/fixtures';
import { mockApi } from '../../../../../test/http';
import { renderApp } from '../../../../../test/render';

type Reply = { status?: number; body?: unknown };

const variant = coffee.variants[0]!;
const item = { productId: coffee.id, variantId: variant.id, quantity: 2 };
const checkout = { item, contact: null, transactionId: null, paymentAttemptKey: null };

const created = { id: 'trx-1', reference: 'ORD-1', status: 'PENDING' };

const serve = ({
  token = (): Reply | Promise<Reply> => ({ status: 201, body: { data: { id: 'tok_test_1' } } }),
  transaction = (): Reply | Promise<Reply> => ({ status: 201, body: created }),
} = {}) => {
  const calls: { token: Request[]; transactions: Request[] } = { token: [], transactions: [] };
  mockApi({
    [`GET /products/${coffee.id}`]: () => ({ body: coffee }),
    'GET /checkout/config': () => ({ body: checkoutConfig }),
    'POST /v1/tokens/cards': (request) => (calls.token.push(request.clone()), token()),
    'POST /transactions': (request) => (calls.transactions.push(request.clone()), transaction()),
  });
  return calls;
};

const field = (name: string | RegExp) => screen.getByLabelText(name);

const submitButton = () => screen.findByRole('button', { name: 'Revisar pedido' });

const mobileSubmitButton = () => screen.findByRole('button', { name: /^Revisar pedido · / });

async function fillContact() {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Nombre completo'), contact.fullName);
  await user.type(field('Correo electrónico'), contact.email);
  await user.type(field('Celular o teléfono fijo'), contact.phoneNumber);
  await user.selectOptions(field('Departamento'), 'Quindío');
  await user.selectOptions(field('Ciudad o municipio'), 'Armenia');
  await user.type(field('Dirección'), contact.addressLine1);
  return user;
}

async function fillCard(user = userEvent.setup()) {
  await user.type(field('Número de la tarjeta'), '4242424242424242');
  await user.type(field('Nombre como aparece en la tarjeta'), 'Yesid Hernandez');
  await user.type(field('Vencimiento (MM/AA)'), '0830');
  await user.type(field('CVC'), '123');
  return user;
}

async function reviewOrder() {
  const user = await fillContact();
  await fillCard(user);
  await user.click(await submitButton());
  return { user, dialog: await screen.findByRole('dialog', { name: 'Revise su pedido' }) };
}

async function acceptAndPay(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  await user.click(within(dialog).getByRole('checkbox', { name: /términos y condiciones/ }));
  await user.click(within(dialog).getByRole('button', { name: /^Pagar/ }));
}

afterEach(() => {
  jest.restoreAllMocks();
  sessionStorage.clear();
});

describe('PaymentPage', () => {
  it('sends the visitor back to the catalog when nothing was chosen', async () => {
    mockApi({ 'GET /products': () => ({ body: [] }) });

    const { router } = renderApp('/pago');

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('shows what is being bought and the total to pay', async () => {
    serve();

    renderApp('/pago', { checkout });

    const order = await screen.findByRole('region', { name: 'Su pedido' });
    expect(await within(order).findByText('Café Sierra Nevada')).toBeInTheDocument();
    expect(within(order).getByText('250 g · En grano · 2 unidades')).toBeInTheDocument();
    expect(await within(order).findByText(/^\$\s64\.000$/)).toBeInTheDocument();
  });

  it('reassures about the card data next to the pay button', async () => {
    serve();
    renderApp('/pago', { checkout });

    const button = await submitButton();
    expect(button.nextElementSibling).toHaveTextContent(
      'Pago seguro con tarjeta. No guardamos los datos de su tarjeta.',
    );
  });

  it('mentions the card data only next to the review buttons, not in a page footer', async () => {
    serve();
    renderApp('/pago', { checkout });
    await submitButton();

    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
    expect(screen.queryByText(/procesados por la pasarela/)).not.toBeInTheDocument();
  });

  it('keeps the review buttons disabled until every required field has a value', async () => {
    serve();
    renderApp('/pago', { checkout });
    const buttons = [await submitButton(), await mobileSubmitButton()];
    for (const button of buttons) expect(button).toBeDisabled();

    const user = await fillContact();
    for (const button of buttons) expect(button).toBeDisabled();
    await fillCard(user);

    for (const button of buttons) expect(button).toBeEnabled();
    await user.clear(field('Dirección'));
    for (const button of buttons) expect(button).toBeDisabled();
  });

  it('places the mobile review button at the end of the form instead of fixing it to the screen', async () => {
    serve();
    renderApp('/pago', { checkout });

    const button = await mobileSubmitButton();

    expect(button.closest('form')).toHaveAttribute('id', 'payment-form');
    expect(button.closest('.fixed')).toBeNull();
  });

  it('explains in Spanish what is wrong and focuses the first field to fix', async () => {
    serve();
    renderApp('/pago', { checkout });
    const user = await fillContact();
    await fillCard(user);
    await user.clear(field('Nombre completo'));
    await user.type(field('Nombre completo'), 'Al');
    await user.clear(field('Número de la tarjeta'));
    await user.type(field('Número de la tarjeta'), '4242424242424241');

    await user.click(await submitButton());

    expect(field('Número de la tarjeta')).toHaveFocus();
    expect(field('Número de la tarjeta')).toHaveAttribute('aria-invalid', 'true');
    expect(field('Nombre completo')).toHaveAccessibleDescription('Escriba su nombre completo');
    expect(field('Número de la tarjeta')).toHaveAccessibleDescription(
      'Revise el número de la tarjeta',
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists only the cities of the chosen department', async () => {
    serve();
    renderApp('/pago', { checkout });
    const city = await screen.findByLabelText('Ciudad o municipio');

    expect(city).toBeDisabled();
    await userEvent.selectOptions(field('Departamento'), 'Quindío');

    expect(city).toBeEnabled();
    expect(within(city).getByRole('option', { name: 'Armenia' })).toBeInTheDocument();
    expect(within(city).queryByRole('option', { name: 'Medellín' })).not.toBeInTheDocument();
  });

  it('formats the card number and shows its brand', async () => {
    serve();
    renderApp('/pago', { checkout });

    await userEvent.type(await screen.findByLabelText('Número de la tarjeta'), '5555555555554444');

    expect(field('Número de la tarjeta')).toHaveValue('5555 5555 5555 4444');
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument();
  });

  it('fills in the contact details saved from a previous visit', async () => {
    serve();

    renderApp('/pago', { checkout: { ...checkout, contact } });

    expect(await screen.findByLabelText('Nombre completo')).toHaveValue('Yesid Hernandez');
    expect(field('Ciudad o municipio')).toHaveValue('63001');
  });

  it('summarizes the order and pays only after accepting both documents', async () => {
    const calls = serve();
    const { router, store } = renderApp('/pago', { checkout });

    const { user, dialog } = await reviewOrder();

    expect(within(dialog).getByText('VISA •••• 4242')).toBeInTheDocument();
    expect(within(dialog).getByText('Calle 21 # 14-30')).toBeInTheDocument();
    expect(within(dialog).getByText('Armenia, Quindío')).toBeInTheDocument();
    const contactBox = within(dialog).getByRole('group', { name: 'Contacto' });
    expect(within(contactBox).getByText('Yesid Hernandez')).toBeInTheDocument();
    expect(within(contactBox).getByText('yesid@example.com')).toBeInTheDocument();
    expect(within(contactBox).getByText('300 123 4567')).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Café Sierra Nevada · 250 g · En grano × 2/),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /^Pagar/ })).toBeDisabled();
    expect(store.getState().checkout.contact).toMatchObject({ fullName: 'Yesid Hernandez' });

    await acceptAndPay(user, dialog);

    await waitFor(() => expect(router.state.location.pathname).toBe('/estado/trx-1'));
    expect(await calls.token[0]!.json()).toMatchObject({ number: '4242424242424242', cvc: '123' });
    const [request] = calls.transactions;
    expect(request!.headers.get('Idempotency-Key')).toMatch(/^[\w-]{8,64}$/);
    const body = await request!.json();
    expect(body).toMatchObject({
      variantId: variant.id,
      quantity: 2,
      payment: {
        cardToken: 'tok_test_1',
        acceptanceToken: checkoutConfig.acceptanceToken,
        personalDataAuthToken: checkoutConfig.personalDataAuthToken,
      },
    });
    expect(JSON.stringify(body)).not.toContain('4242');
    expect(store.getState().checkout.transactionId).toBe('trx-1');
    expect(JSON.stringify(store.getState())).not.toContain('4242424242424242');
  });

  it('keeps the same payment attempt when retrying after a gateway outage', async () => {
    let replies = 0;
    const calls = serve({
      transaction: () =>
        ++replies === 1
          ? { status: 503, body: { code: 'PAYMENT_GATEWAY_UNAVAILABLE', message: 'down' } }
          : { status: 201, body: created },
    });
    const { router } = renderApp('/pago', { checkout });
    const { user, dialog } = await reviewOrder();

    await acceptAndPay(user, dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'La pasarela de pagos no responde. Intente de nuevo en unos minutos.',
    );
    await user.click(within(dialog).getByRole('button', { name: /^Pagar/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/estado/trx-1'));
    expect(calls.token).toHaveLength(1);
    expect(calls.transactions[1]!.headers.get('Idempotency-Key')).toBe(
      calls.transactions[0]!.headers.get('Idempotency-Key'),
    );
  });

  it('explains a card the gateway refuses to tokenize', async () => {
    const calls = serve({ token: () => ({ status: 422, body: {} }) });
    renderApp('/pago', { checkout });
    const { user, dialog } = await reviewOrder();

    await acceptAndPay(user, dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No pudimos validar la tarjeta. Revise los datos e intente de nuevo.',
    );
    expect(calls.transactions).toHaveLength(0);
  });

  it('explains when stock ran out while paying', async () => {
    serve({
      transaction: () => ({ status: 409, body: { code: 'INSUFFICIENT_STOCK', message: 'no' } }),
    });
    const { store } = renderApp('/pago', { checkout });
    const { user, dialog } = await reviewOrder();

    await acceptAndPay(user, dialog);

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Ya no hay unidades suficientes de este producto.',
    );
    expect(store.getState().checkout.paymentAttemptKey).toBeNull();
  });

  it('underlines the legal document links so they read as links', async () => {
    serve();
    renderApp('/pago', { checkout });
    const { dialog } = await reviewOrder();

    for (const name of ['términos y condiciones', 'tratamiento de mis datos personales']) {
      expect(within(dialog).getByRole('link', { name })).toHaveClass('underline');
    }
  });

  it('lets the visitor close the summary to fix the details', async () => {
    serve();
    renderApp('/pago', { checkout });
    const { user, dialog } = await reviewOrder();

    await user.click(within(dialog).getByRole('button', { name: 'Cerrar resumen' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(field('Nombre completo')).toHaveValue('Yesid Hernandez');
  });

  it('continues to the payment status when the transaction was already created', async () => {
    serve();

    const { router } = renderApp('/pago', { checkout: { ...checkout, transactionId: 'trx-9' } });

    await waitFor(() => expect(router.state.location.pathname).toBe('/estado/trx-9'));
  });

  it('remembers the payment key before creating the transaction', async () => {
    let keyWhileCreating: string | null = null;
    const app: { store?: ReturnType<typeof renderApp>['store'] } = {};
    const calls = serve({
      transaction: () => {
        keyWhileCreating = app.store!.getState().checkout.paymentAttemptKey;
        return { status: 201, body: created };
      },
    });
    app.store = renderApp('/pago', { checkout }).store;
    const { user, dialog } = await reviewOrder();

    await acceptAndPay(user, dialog);

    await waitFor(() => expect(calls.transactions).toHaveLength(1));
    expect(keyWhileCreating).toBe(calls.transactions[0]!.headers.get('Idempotency-Key'));
    await waitFor(() => expect(app.store!.getState().checkout.paymentAttemptKey).toBeNull());
  });

  it('reuses the remembered payment key after a refresh so the order is not charged twice', async () => {
    const calls = serve();
    renderApp('/pago', { checkout: { ...checkout, paymentAttemptKey: 'stored-attempt-key' } });
    const { user, dialog } = await reviewOrder();

    await acceptAndPay(user, dialog);

    await waitFor(() => expect(calls.transactions).toHaveLength(1));
    expect(calls.transactions[0]!.headers.get('Idempotency-Key')).toBe('stored-attempt-key');
  });

  it('keeps paying and shows the result on the page when the summary is closed meanwhile', async () => {
    let release: (reply: Reply) => void = () => {};
    const calls = serve({
      transaction: () => new Promise<Reply>((resolve) => (release = resolve)),
    });
    renderApp('/pago', { checkout });
    const { user, dialog } = await reviewOrder();

    await acceptAndPay(user, dialog);
    await waitFor(() => expect(calls.transactions).toHaveLength(1));
    act(() => (dialog as HTMLDialogElement).close());

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    for (const button of screen.getAllByRole('button', { name: 'Procesando pago…' })) {
      expect(button).toBeDisabled();
    }
    await act(async () =>
      release({ status: 503, body: { code: 'PAYMENT_GATEWAY_UNAVAILABLE', message: 'down' } }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'La pasarela de pagos no responde. Intente de nuevo en unos minutos.',
    );
    expect(calls.transactions).toHaveLength(1);
  });

  it('shows each real payment step while the order is being paid', async () => {
    let releaseToken: (reply: Reply) => void = () => {};
    let releaseTransaction: (reply: Reply) => void = () => {};
    serve({
      token: () => new Promise<Reply>((resolve) => (releaseToken = resolve)),
      transaction: () => new Promise<Reply>((resolve) => (releaseTransaction = resolve)),
    });
    const { router } = renderApp('/pago', { checkout });
    const { user, dialog } = await reviewOrder();

    await acceptAndPay(user, dialog);

    const status = await within(dialog).findByRole('status');
    expect(status).toHaveTextContent('Validando su tarjeta');
    expect(within(dialog).getByRole('heading', { level: 1 })).toHaveTextContent(
      'Procesando su pago',
    );
    expect(within(dialog).queryByRole('checkbox')).not.toBeInTheDocument();

    await act(async () => releaseToken({ status: 201, body: { data: { id: 'tok_test_1' } } }));
    await waitFor(() => expect(status).toHaveTextContent('Confirmando el pago'));

    await act(async () => releaseTransaction({ status: 201, body: created }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/estado/${created.id}`));
  });
});
