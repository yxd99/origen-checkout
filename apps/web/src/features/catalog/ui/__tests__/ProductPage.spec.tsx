import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { checkoutConfig, coffee, grinder } from '../../../../../test/fixtures';
import { mockApi } from '../../../../../test/http';
import { renderApp } from '../../../../../test/render';

const [smallBeans, , largeBeans, largeGround] = coffee.variants;

const serve = (
  product = coffee,
  config: () => { status?: number; body?: unknown } = () => ({ body: checkoutConfig }),
) =>
  mockApi({
    [`GET /products/${product.id}`]: () => ({ body: product }),
    'GET /checkout/config': config,
  });

const totals = () => screen.findByRole('region', { name: 'Resumen de la compra' });

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ProductPage', () => {
  it('shows the first variant in stock with its price and the order total', async () => {
    serve();

    renderApp(`/productos/${coffee.id}`);

    expect(await screen.findByRole('heading', { name: 'Café Sierra Nevada' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '250 g' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'En grano' })).toBeChecked();
    expect(screen.getByText('30 disponibles')).toBeInTheDocument();
    expect(await within(await totals()).findByText(/^\$\s38\.000$/)).toBeInTheDocument();
  });

  it('switches variant when an option changes and keeps the choice in the store', async () => {
    const { store } = (serve(), renderApp(`/productos/${coffee.id}`));

    await userEvent.click(await screen.findByRole('radio', { name: '500 g' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Molido' }));

    expect(screen.getByText('Quedan 4')).toBeInTheDocument();
    expect(store.getState().checkout.item).toEqual({
      productId: coffee.id,
      variantId: largeGround!.id,
      quantity: 1,
    });
  });

  it('caps the quantity at the units in stock', async () => {
    serve();
    renderApp(`/productos/${coffee.id}`, {
      checkout: {
        item: { productId: coffee.id, variantId: largeGround!.id, quantity: 3 },
        contact: null,
        transactionId: null,
        paymentAttemptKey: null,
      },
    });

    const more = await screen.findByRole('button', { name: 'Agregar una unidad' });
    await userEvent.click(more);

    expect(screen.getByRole('status')).toHaveTextContent('4');
    expect(more).toBeDisabled();
    expect(await within(await totals()).findByText('Producto (4 unidades)')).toBeInTheDocument();
  });

  it('lowers the quantity and keeps at least one unit', async () => {
    serve();
    renderApp(`/productos/${coffee.id}`, {
      checkout: {
        item: { productId: coffee.id, variantId: largeBeans!.id, quantity: 2 },
        contact: null,
        transactionId: null,
        paymentAttemptKey: null,
      },
    });

    const less = await screen.findByRole('button', { name: 'Quitar una unidad' });
    await userEvent.click(less);

    expect(screen.getByRole('status')).toHaveTextContent('1');
    expect(less).toBeDisabled();
  });

  it('keeps the selected quantity when the variant changes if there is enough stock', async () => {
    const { store } =
      (serve(),
      renderApp(`/productos/${coffee.id}`, {
        checkout: {
          item: { productId: coffee.id, variantId: smallBeans!.id, quantity: 8 },
          contact: null,
          transactionId: null,
          paymentAttemptKey: null,
        },
      }));

    await userEvent.click(await screen.findByRole('radio', { name: 'Molido' }));
    await userEvent.click(screen.getByRole('radio', { name: '500 g' }));

    expect(store.getState().checkout.item?.quantity).toBe(4);
  });

  it('remembers the item and goes to payment', async () => {
    const { router, store } = (serve(), renderApp(`/productos/${coffee.id}`));

    await within(await totals()).findByText('Total');
    await userEvent.click(screen.getByRole('button', { name: 'Pagar con tarjeta' }));

    expect(router.state.location.pathname).toBe('/pago');
    expect(store.getState().checkout.item).toEqual({
      productId: coffee.id,
      variantId: smallBeans!.id,
      quantity: 1,
    });
  });

  it('does not sell a sold out product', async () => {
    serve({ ...grinder, variants: [{ ...grinder.variants[0]!, stock: 0 }] });

    renderApp(`/productos/${grinder.id}`);

    expect(await screen.findByRole('button', { name: 'Agotado' })).toBeDisabled();
    expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Agregar una unidad' })).toBeDisabled();
  });

  it('asks to retry when the fees cannot be loaded', async () => {
    serve(coffee, () => ({ status: 503, body: {} }));

    renderApp(`/productos/${coffee.id}`);

    expect(
      await within(await totals()).findByText('No pudimos calcular el envío.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pagar con tarjeta' })).toBeDisabled();
  });

  it('shows the not found page for an unknown product', async () => {
    mockApi({ 'GET /products/missing': () => ({ status: 400, body: {} }) });

    renderApp('/productos/missing');

    expect(
      await screen.findByRole('heading', { name: 'No encontramos esta página' }),
    ).toBeInTheDocument();
  });

  it('explains when the product cannot be loaded', async () => {
    mockApi({ [`GET /products/${coffee.id}`]: () => ({ status: 503, body: {} }) });

    renderApp(`/productos/${coffee.id}`);

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos cargar el producto.');
  });
});
