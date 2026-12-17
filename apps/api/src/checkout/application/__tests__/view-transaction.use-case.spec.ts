import { beforeEach, describe, expect, it } from '@jest/globals';

import { checkoutRequest, checkoutWorld } from '../../../../test/doubles/checkout';
import { HmacTransactionAccess } from '../../infrastructure/security/hmac-transaction-access';
import { GetTransactionUseCase } from '../get-transaction.use-case';
import { PaymentSettlement } from '../payment-settlement';
import { ViewTransactionUseCase } from '../view-transaction.use-case';

describe('ViewTransactionUseCase', () => {
  const access = new HmacTransactionAccess('a-test-secret-that-is-long-enough-123456');
  let world: ReturnType<typeof checkoutWorld>;
  let viewTransaction: ViewTransactionUseCase;
  let id: string;

  beforeEach(async () => {
    world = checkoutWorld();
    viewTransaction = new ViewTransactionUseCase(
      access,
      new GetTransactionUseCase(
        world.transactions,
        world.gateway,
        new PaymentSettlement(world.transactions),
      ),
    );
    const created = await world.createTransaction.execute(checkoutRequest);
    id = created.isOk() ? created.value.id : '';
  });

  it('returns the transaction to whoever holds its access token', async () => {
    const result = await viewTransaction.execute(id, access.issue(id));

    expect(result.isOk() && result.value.id).toBe(id);
  });

  it('answers not found without a valid token, as if the transaction did not exist', async () => {
    const missing = await viewTransaction.execute(id, undefined);
    const wrong = await viewTransaction.execute(id, access.issue('another-id'));

    for (const result of [missing, wrong]) {
      expect(result.isErr() && result.error).toMatchObject({ code: 'TRANSACTION_NOT_FOUND' });
    }
  });
});
