import { describe, expect, it } from '@jest/globals';

import { formatPhone } from '../phone';

describe('formatPhone', () => {
  it('groups mobile and landline numbers as 3-3-4', () => {
    expect(formatPhone('3001234567')).toBe('300 123 4567');
    expect(formatPhone('6067401234')).toBe('606 740 1234');
  });

  it('leaves numbers of other lengths untouched', () => {
    expect(formatPhone(' 7401234 ')).toBe('7401234');
  });
});
