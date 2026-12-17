export const TransactionStatus = {
  Pending: 'PENDING',
  Approved: 'APPROVED',
  Declined: 'DECLINED',
  Voided: 'VOIDED',
  Error: 'ERROR',
} as const;

export type TransactionStatus = (typeof TransactionStatus)[keyof typeof TransactionStatus];

export type FinalTransactionStatus = Exclude<TransactionStatus, typeof TransactionStatus.Pending>;

export const TRANSACTION_STATUSES = Object.values(TransactionStatus);

export function isTransactionStatus(value: string): value is TransactionStatus {
  return (TRANSACTION_STATUSES as readonly string[]).includes(value);
}

export function isFinalTransactionStatus(
  status: TransactionStatus,
): status is FinalTransactionStatus {
  return status !== TransactionStatus.Pending;
}
