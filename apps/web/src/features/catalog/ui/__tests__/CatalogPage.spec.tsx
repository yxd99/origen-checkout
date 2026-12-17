import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { coffee, grinder } from '../../../../../test/fixtures';
import { mockApi } from '../../../../../test/http';
import { renderApp } from '../../../../../test/render';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('CatalogPage', () => {
  it('lists products with their starting price, presentations and stock', async () => {
    mockApi({ 'GET /products': () => ({ body: [coffee, grinder] }) });

    renderApp('/');

    const coffeeCard = await screen.findByRole('link', { name: /Café Sierra Nevada/ });
    expect(coffeeCard).toHaveAttribute('href', `/productos/${coffee.id}`);
    expect(within(coffeeCard).getByText(/Desde/)).toHaveTextContent(/^Desde \$\s26\.000$/);
    expect(within(coffeeCard).getByText('250 g · 500 g')).toBeInTheDocument();

    const grinderCard = screen.getByRole('link', { name: /Molino manual de cerámica/ });
    expect(within(grinderCard).getByText(/^\$\s189\.000$/)).toBeInTheDocument();
    expect(within(grinderCard).queryByText(/Desde/)).not.toBeInTheDocument();
    expect(within(grinderCard).getByText('Quedan 5')).toBeInTheDocument();
  });

  it('shows placeholders while the products load', async () => {
    mockApi({ 'GET /products': () => new Promise(() => undefined) });

    renderApp('/');

    expect(await screen.findByRole('list', { name: 'Cargando productos' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
  });

  it('explains the failure and retries on demand', async () => {
    const fetchMock = mockApi({ 'GET /products': () => ({ status: 503, body: {} }) });

    renderApp('/');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos cargar los productos.');

    fetchMock.mockRestore();
    mockApi({ 'GET /products': () => ({ body: [grinder] }) });
    await userEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));

    expect(await screen.findByRole('link', { name: /Molino manual/ })).toBeInTheDocument();
  });

  it('tells the visitor when there are no products yet', async () => {
    mockApi({ 'GET /products': () => ({ body: [] }) });

    renderApp('/');

    expect(await screen.findByText('Pronto tendremos productos disponibles.')).toBeInTheDocument();
  });
});
