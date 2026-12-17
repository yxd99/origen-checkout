import { describe, expect, it } from '@jest/globals';

import {
  isFinalTransactionStatus,
  isTransactionStatus,
  TRANSACTION_STATUSES,
  TransactionStatus,
} from '../transaction-status';

describe('TransactionStatus', () => {
  it('lists every status in lifecycle order', () => {
    expect(TRANSACTION_STATUSES).toEqual(['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR']);
  });

  it('treats only PENDING as non final', () => {
    const finals = TRANSACTION_STATUSES.filter(isFinalTransactionStatus);

    expect(finals).toEqual([
      TransactionStatus.Approved,
      TransactionStatus.Declined,
      TransactionStatus.Voided,
      TransactionStatus.Error,
    ]);
  });

  it('recognizes only known statuses', () => {
    expect(isTransactionStatus('APPROVED')).toBe(true);
    expect(isTransactionStatus('approved')).toBe(false);
    expect(isTransactionStatus('REFUNDED')).toBe(false);
  });
});
