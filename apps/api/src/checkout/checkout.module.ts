import { Module } from '@nestjs/common';

import { env } from '../config/env.js';
import type { ProductRepository } from '../products/domain/product.repository.js';
import { PRODUCT_REPOSITORY } from '../products/domain/product.repository.js';
import { ProductsModule } from '../products/products.module.js';
import { ApplyPaymentUpdateUseCase } from './application/apply-payment-update.use-case.js';
import { CreateTransactionUseCase } from './application/create-transaction.use-case.js';
import { GetCheckoutConfigUseCase } from './application/get-checkout-config.use-case.js';
import { GetTransactionUseCase } from './application/get-transaction.use-case.js';
import { PaymentSettlement } from './application/payment-settlement.js';
import { ReconcilePendingTransactionsUseCase } from './application/reconcile-pending-transactions.use-case.js';
import type { PaymentGateway } from './domain/payment-gateway.js';
import { PAYMENT_GATEWAY } from './domain/payment-gateway.js';
import type { TransactionRepository } from './domain/transaction.repository.js';
import { TRANSACTION_REPOSITORY } from './domain/transaction.repository.js';
import { HttpPaymentGateway } from './infrastructure/gateway/http-payment-gateway.js';
import { CheckoutController } from './infrastructure/http/checkout.controller.js';
import {
  GATEWAY_EVENTS_SECRET,
  PaymentWebhookController,
} from './infrastructure/http/payment-webhook.controller.js';
import { ReconciliationScheduler } from './infrastructure/jobs/reconciliation.scheduler.js';
import { PrismaTransactionRepository } from './infrastructure/persistence/prisma-transaction.repository.js';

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
        new GetCheckoutConfigUseCase(gateway, { ...fees, publicKey: env.GATEWAY_PUBLIC_KEY }),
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
