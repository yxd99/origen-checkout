import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { StockNote } from '../StockNote';

describe('StockNote', () => {
  it('highlights a sold out product', () => {
    render(<StockNote units={0} />);

    expect(screen.getByText('Agotado')).toHaveClass('text-warning');
  });

  it('keeps a quiet tone when there is plenty of stock', () => {
    render(<StockNote units={30} />);

    expect(screen.getByText('30 disponibles')).toHaveClass('text-muted');
  });
});
