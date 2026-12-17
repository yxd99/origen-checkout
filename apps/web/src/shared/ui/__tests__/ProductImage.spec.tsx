import { describe, expect, it } from '@jest/globals';
import { fireEvent, render, screen } from '@testing-library/react';

import { ProductImage } from '../ProductImage';

describe('ProductImage', () => {
  it('describes the photo with the product name', () => {
    render(<ProductImage src="/cafe.webp" name="Café Sierra Nevada" />);

    expect(screen.getByRole('img', { name: 'Café Sierra Nevada' })).toHaveAttribute(
      'src',
      '/cafe.webp',
    );
  });

  it('falls back to the initial when the photo cannot load', () => {
    render(<ProductImage src="/missing.webp" name="Café Sierra Nevada" />);

    fireEvent.error(screen.getByRole('img'));

    const fallback = screen.getByRole('img', { name: 'Café Sierra Nevada' });
    expect(fallback.tagName).toBe('DIV');
    expect(fallback).toHaveTextContent('C');
  });
});
