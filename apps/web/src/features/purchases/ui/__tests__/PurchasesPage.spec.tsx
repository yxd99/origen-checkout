import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { approvedTransaction, contact } from '../../../../../test/fixtures';
import { mockApi } from '../../../../../test/http';
import { renderApp } from '../../../../../test/render';
import type { Purchase } from '../../model/purchases.slice';

const purchase = (id: string, overrides: Partial<Purchase> = {}): Purchase => ({
  id,
  reference: `ORD-${id}`,
  productName: `Producto ${id}`,
  variantLabel: null,
  quantity: 1,
  totalInCents: 6_400_000,
  status: 'APPROVED',
  createdAt: '2026-12-17T14:15:00.000Z',
  accessToken: `token-${id}`,
  ...overrides,
});

const coffeeOrder = purchase('cafe', {
  productName: 'Café Sierra Nevada',
  variantLabel: '500 g · En grano',
  quantity: 2,
  totalInCents: 10_800_000,
});
const declined = purchase('molino', { status: 'DECLINED' });
const voided = purchase('filtro', { status: 'VOIDED' });
const failed = purchase('jarra', { status: 'ERROR' });

const open = (items: Purchase[], checkout = {}) =>
  renderApp('/compras', {
    purchases: { items },
    checkout: {
      item: null,
      contact: null,
      transactionId: null,
      paymentAttemptKey: null,
      ...checkout,
    },
  });

const orders = () => within(screen.getByRole('list', { name: 'Compras' })).getAllByRole('link');
const orderNames = () => orders().map((link) => within(link).getByRole('heading').textContent);

afterEach(() => {
  jest.restoreAllMocks();
});

describe('PurchasesPage', () => {
  it('lists each purchase with what was paid and a link to its status', () => {
    open([coffeeOrder, declined, voided, failed]);

    expect(screen.getByRole('heading', { level: 1, name: 'Mis compras' })).toBeInTheDocument();
    const [first, second, third, fourth] = orders();
    expect(first).toHaveAttribute('href', '/estado/cafe');
    expect(first).toHaveTextContent('Aprobado');
    expect(first).toHaveTextContent('Café Sierra Nevada');
    expect(first).toHaveTextContent('500 g · En grano × 2');
    expect(first).toHaveTextContent('ORD-cafe');
    expect(first).toHaveTextContent('$ 108.000');
    expect(first!.querySelector('time')).toHaveAttribute('datetime', '2026-12-17T14:15:00.000Z');
    expect(first!.querySelector('time')).toHaveTextContent(/^17 dic\.? 2026 · 9:15 a\. m\.$/);
    expect(second).toHaveTextContent('Rechazado');
    expect(third).toHaveTextContent('Anulado');
    expect(fourth).toHaveTextContent('Con error');
  });

  it('asks the API only for the pending payments and shows their new status', async () => {
    const tokens: (string | null)[] = [];
    mockApi({
      'GET /transactions/chemex': (request) => {
        tokens.push(request.headers.get('X-Transaction-Token'));
        return { body: { ...approvedTransaction, id: 'chemex' } };
      },
    });

    open([purchase('chemex', { status: 'PENDING' }), declined]);

    expect(orders()[0]).toHaveTextContent('Pendiente');
    await waitFor(() => expect(orders()[0]).toHaveTextContent('Aprobado'));
    expect(tokens).toEqual(['token-chemex']);
  });

  it('filters by status, grouping every payment that did not go through', async () => {
    const user = userEvent.setup();
    open([coffeeOrder, declined, voided, failed]);
    const filter = (name: string) => screen.getByRole('button', { name });
    expect(filter('Todas')).toHaveAttribute('aria-pressed', 'true');

    await user.click(filter('No aprobadas'));
    expect(orderNames()).toEqual(['Producto molino', 'Producto filtro', 'Producto jarra']);
    expect(filter('No aprobadas')).toHaveAttribute('aria-pressed', 'true');
    expect(filter('Todas')).toHaveAttribute('aria-pressed', 'false');

    await user.click(filter('Aprobadas'));
    expect(orderNames()).toEqual(['Café Sierra Nevada']);

    await user.click(filter('Pendientes'));
    expect(screen.queryByRole('list', { name: 'Compras' })).not.toBeInTheDocument();
    expect(screen.getByText('No tiene compras con este estado.')).toBeInTheDocument();
  });

  it('clears the history only after confirming', async () => {
    const user = userEvent.setup();
    const { store } = open([coffeeOrder]);
    const clear = () =>
      user.click(screen.getByRole('button', { name: 'Borrar historial de este navegador' }));

    await clear();
    const dialog = screen.getByRole('dialog', { name: '¿Borrar sus compras de este navegador?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(orders()).toHaveLength(1);

    await clear();
    await user.click(screen.getByRole('button', { name: 'Sí, borrar' }));
    expect(store.getState().purchases.items).toEqual([]);
    expect(screen.getByRole('heading', { name: 'Aún no tiene compras' })).toBeInTheDocument();
  });

  it('lets go of the payment in progress when its history is cleared', async () => {
    mockApi({ 'GET /transactions/chemex': () => ({ status: 503, body: {} }) });
    const user = userEvent.setup();
    const { store } = open([purchase('chemex', { status: 'PENDING' })], {
      item: { productId: 'p-1', variantId: 'v-1', quantity: 1 },
      contact,
      transactionId: 'chemex',
    });

    await user.click(screen.getByRole('button', { name: 'Borrar historial de este navegador' }));
    await user.click(screen.getByRole('button', { name: 'Sí, borrar' }));

    expect(store.getState().checkout).toEqual({
      item: null,
      contact,
      transactionId: null,
      paymentAttemptKey: null,
    });
  });

  it('invites to the catalog when there are no purchases', () => {
    open([]);

    expect(screen.getByRole('heading', { name: 'Aún no tiene compras' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver el catálogo' })).toHaveAttribute('href', '/');
    expect(screen.queryByRole('button', { name: 'Todas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Borrar/ })).not.toBeInTheDocument();
  });
});
