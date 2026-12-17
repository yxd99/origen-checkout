import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { mockApi } from '../../../test/http';
import { renderApp } from '../../../test/render';
import { STORE_NAME } from '../brand';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AppLayout', () => {
  it('offers a skip link to the main content and a link home', async () => {
    mockApi({ 'GET /products': () => ({ body: [] }) });

    renderApp('/');

    expect(screen.getByRole('link', { name: 'Ir al contenido' })).toHaveAttribute(
      'href',
      '#contenido',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenido');
    expect(screen.getByRole('link', { name: STORE_NAME })).toHaveAttribute('href', '/');
  });

  it('links to the purchases, and back to the store from them', async () => {
    mockApi({ 'GET /products': () => ({ body: [] }) });
    const user = userEvent.setup();
    renderApp('/');
    const header = within(screen.getByRole('banner'));

    await user.click(header.getByRole('link', { name: 'Mis compras' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Mis compras' })).toBeInTheDocument();
    expect(header.queryByRole('link', { name: 'Mis compras' })).not.toBeInTheDocument();
    expect(header.getByRole('link', { name: 'Volver a la tienda' })).toHaveAttribute('href', '/');
  });

  it('shows a not found page with a way back for unknown paths', () => {
    renderApp('/no-existe');

    expect(screen.getByRole('heading', { name: 'No encontramos esta página' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a la tienda' })).toHaveAttribute('href', '/');
  });
});
