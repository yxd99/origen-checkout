import { describe, expect, it } from '@jest/globals';

import { phoneNumberSchema } from '../common';

describe('phoneNumberSchema', () => {
  it.each(['3001234567', '3209876543', '6013198300', '6024861234', '6067401234', '6087654321'])(
    'accepts the Colombian mobile or landline number %s',
    (value) => {
      expect(phoneNumberSchema.safeParse(value).success).toBe(true);
    },
  );

  it.each(['6031234567', '6091234567', '1234567890', '300123456', '30012345678', '300-123-4567'])(
    'rejects %s',
    (value) => {
      const result = phoneNumberSchema.safeParse(value);

      expect(result.success).toBe(false);
      expect(result.error?.issues[0]?.message).toBe('Enter a 10 digit mobile or landline number');
    },
  );
});
