import type { PersistenceError } from '../../shared/domain/domain-error';
import { AsyncResult, err } from '../../shared/domain/result';
import type { TransactionNotFoundError } from '../domain/checkout.errors';
import { transactionNotFound } from '../domain/checkout.errors';
import type { Transaction } from '../domain/transaction';
import type { TransactionAccess } from '../domain/transaction-access';
import type { GetTransactionUseCase } from './get-transaction.use-case';

export class ViewTransactionUseCase {
  constructor(
    private readonly access: TransactionAccess,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  execute(
    id: string,
    accessToken: string | undefined,
  ): AsyncResult<Transaction, TransactionNotFoundError | PersistenceError> {
    if (!this.access.verify(id, accessToken)) {
      return AsyncResult.from(err<Transaction, TransactionNotFoundError>(transactionNotFound(id)));
    }
    return this.getTransaction.execute(id);
  }
}
