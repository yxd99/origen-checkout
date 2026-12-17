import { Module } from '@nestjs/common';

import { env } from '../config/env';
import type { ProductRepository } from '../products/domain/product.repository';
import { PRODUCT_REPOSITORY } from '../products/domain/product.repository';
import { ProductsModule } from '../products/products.module';
import { ApplyPaymentUpdateUseCase } from './application/apply-payment-update.use-case';
import { CreateTransactionUseCase } from './application/create-transaction.use-case';
import { GetCheckoutConfigUseCase } from './application/get-checkout-config.use-case';
import { GetTransactionUseCase } from './application/get-transaction.use-case';
import { PaymentSettlement } from './application/payment-settlement';
import { ReconcilePendingTransactionsUseCase } from './application/reconcile-pending-transactions.use-case';
import { ViewTransactionUseCase } from './application/view-transaction.use-case';
import type { PaymentGateway } from './domain/payment-gateway';
import { PAYMENT_GATEWAY } from './domain/payment-gateway';
import type { TransactionRepository } from './domain/transaction.repository';
import { TRANSACTION_REPOSITORY } from './domain/transaction.repository';
import type { TransactionAccess } from './domain/transaction-access';
import { TRANSACTION_ACCESS } from './domain/transaction-access';
import { HttpPaymentGateway } from './infrastructure/gateway/http-payment-gateway';
import { CheckoutController } from './infrastructure/http/checkout.controller';
import {
  GATEWAY_EVENTS_SECRET,
  PaymentWebhookController,
} from './infrastructure/http/payment-webhook.controller';
import { ReconciliationScheduler } from './infrastructure/jobs/reconciliation.scheduler';
import { PrismaTransactionRepository } from './infrastructure/persistence/prisma-transaction.repository';
import { HmacTransactionAccess } from './infrastructure/security/hmac-transaction-access';

const fees = {
  baseFeeInCents: env.BASE_FEE_IN_CENTS,
  deliveryFeeInCents: env.DELIVERY_FEE_IN_CENTS,
};

@Module({
  imports: [ProductsModule],
  controllers: [CheckoutController, PaymentWebhookController],
  providers: [
    { provide: TRANSACTION_REPOSITORY, useClass: PrismaTransactionRepository },
    { provide: GATEWAY_EVENTS_SECRET, useValue: env.GATEWAY_EVENTS_SECRET },
    {
      provide: TRANSACTION_ACCESS,
      useFactory: () => new HmacTransactionAccess(env.TRANSACTION_ACCESS_SECRET),
    },
    {
      provide: PAYMENT_GATEWAY,
      useFactory: () =>
        new HttpPaymentGateway({
          baseUrl: env.GATEWAY_BASE_URL,
          publicKey: env.GATEWAY_PUBLIC_KEY,
          privateKey: env.GATEWAY_PRIVATE_KEY,
          integritySecret: env.GATEWAY_INTEGRITY_SECRET,
          timeoutMs: env.GATEWAY_TIMEOUT_MS,
        }),
    },
    {
      provide: PaymentSettlement,
      useFactory: (transactions: TransactionRepository) => new PaymentSettlement(transactions),
      inject: [TRANSACTION_REPOSITORY],
    },
    {
      provide: GetCheckoutConfigUseCase,
      useFactory: (gateway: PaymentGateway) =>
        new GetCheckoutConfigUseCase(gateway, {
          ...fees,
          publicKey: env.GATEWAY_PUBLIC_KEY,
          gatewayBaseUrl: env.GATEWAY_BASE_URL,
        }),
      inject: [PAYMENT_GATEWAY],
    },
    {
      provide: CreateTransactionUseCase,
      useFactory: (
        products: ProductRepository,
        transactions: TransactionRepository,
        gateway: PaymentGateway,
      ) => new CreateTransactionUseCase(products, transactions, gateway, fees),
      inject: [PRODUCT_REPOSITORY, TRANSACTION_REPOSITORY, PAYMENT_GATEWAY],
    },
    {
      provide: GetTransactionUseCase,
      useFactory: (
        transactions: TransactionRepository,
        gateway: PaymentGateway,
        settlement: PaymentSettlement,
      ) => new GetTransactionUseCase(transactions, gateway, settlement),
      inject: [TRANSACTION_REPOSITORY, PAYMENT_GATEWAY, PaymentSettlement],
    },
    {
      provide: ViewTransactionUseCase,
      useFactory: (access: TransactionAccess, getTransaction: GetTransactionUseCase) =>
        new ViewTransactionUseCase(access, getTransaction),
      inject: [TRANSACTION_ACCESS, GetTransactionUseCase],
    },
    {
      provide: ApplyPaymentUpdateUseCase,
      useFactory: (
        transactions: TransactionRepository,
        gateway: PaymentGateway,
        settlement: PaymentSettlement,
      ) => new ApplyPaymentUpdateUseCase(transactions, gateway, settlement),
      inject: [TRANSACTION_REPOSITORY, PAYMENT_GATEWAY, PaymentSettlement],
    },
    {
      provide: ReconcilePendingTransactionsUseCase,
      useFactory: (transactions: TransactionRepository, getTransaction: GetTransactionUseCase) =>
        new ReconcilePendingTransactionsUseCase(transactions, getTransaction),
      inject: [TRANSACTION_REPOSITORY, GetTransactionUseCase],
    },
    {
      provide: ReconciliationScheduler,
      useFactory: (reconcile: ReconcilePendingTransactionsUseCase) =>
        new ReconciliationScheduler(reconcile, env.RECONCILE_INTERVAL_MS),
      inject: [ReconcilePendingTransactionsUseCase],
    },
  ],
})
export class CheckoutModule {}
