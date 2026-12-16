export const TRANSACTION_STATUSES = ['PENDING', 'APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] as const;

export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export function isFinalTransactionStatus(status: TransactionStatus): boolean {
  return status !== 'PENDING';
}
