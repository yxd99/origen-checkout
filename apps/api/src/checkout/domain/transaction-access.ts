export const TRANSACTION_ACCESS = Symbol('TransactionAccess');

export interface TransactionAccess {
  issue(transactionId: string): string;
  verify(transactionId: string, token: string | undefined): boolean;
}
