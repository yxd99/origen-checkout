import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { screen } from '@testing-library/react';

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

  it('shows a not found page with a way back for unknown paths', () => {
    renderApp('/no-existe');

    expect(screen.getByRole('heading', { name: 'No encontramos esta página' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver a la tienda' })).toHaveAttribute('href', '/');
  });
});
