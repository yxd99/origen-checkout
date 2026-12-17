import { createHmac, timingSafeEqual } from 'node:crypto';

import type { TransactionAccess } from '../../domain/transaction-access';

export class HmacTransactionAccess implements TransactionAccess {
  constructor(private readonly secret: string) {}

  issue(transactionId: string): string {
    return createHmac('sha256', this.secret).update(transactionId).digest('base64url');
  }

  verify(transactionId: string, token: string | undefined): boolean {
    if (!token) return false;
    const expected = Buffer.from(this.issue(transactionId));
    const given = Buffer.from(token);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }
}
