import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';

import { Logo } from '../Logo';

describe('Logo', () => {
  it('draws the bean as the first letter and still reads the whole name', () => {
    const { container } = render(<Logo name="Origen" />);

    expect(screen.getByText('Origen')).toHaveClass('sr-only');
    expect(screen.getByText('rigen')).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
