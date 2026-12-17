import { describe, expect, it } from '@jest/globals';

import { isFinalTransactionStatus, TRANSACTION_STATUSES } from '../transaction-status';

describe('isFinalTransactionStatus', () => {
  it('treats only PENDING as non final', () => {
    const finals = TRANSACTION_STATUSES.filter(isFinalTransactionStatus);
    expect(finals).toEqual(['APPROVED', 'DECLINED', 'VOIDED', 'ERROR']);
  });
});
