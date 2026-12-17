import type { CreateTransactionRequest } from '@repo/shared';

import { CreateTransactionUseCase } from '../../src/checkout/application/create-transaction.use-case';
import type { Product, ProductVariant } from '../../src/products/domain/product';
import type { ProductRepository } from '../../src/products/domain/product.repository';
import { persistenceError } from '../../src/shared/domain/domain-error';
import { AsyncResult, err, ok } from '../../src/shared/domain/result';
import { insufficientStock } from '../../src/checkout/domain/checkout.errors';
import type {
  AcceptanceTokens,
  CardPaymentRequest,
  GatewayPayment,
  PaymentGateway,
  PaymentGatewayError,
} from '../../src/checkout/domain/payment-gateway';
import type { Transaction } from '../../src/checkout/domain/transaction';
import type {
  GatewayAttachment,
  PendingTransactionDraft,
  TransactionOutcome,
  TransactionRepository,
} from '../../src/checkout/domain/transaction.repository';

export const coffeeVariant: ProductVariant = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9c03',
  sku: 'cafe-sierra-nevada-500g-grano',
  options: [
    { name: 'Presentación', value: '500 g' },
    { name: 'Molienda', value: 'En grano' },
  ],
  priceInCents: 4_800_000,
  stock: 3,
};

export const coffee: Product = {
  id: '0193f1a2-7c4e-7a3b-9d10-2f6f5d3c9b10',
  slug: 'cafe-sierra-nevada',
  name: 'Café Sierra Nevada',
  description: 'Café de origen',
  imageUrl: '/images/products/cafe-sierra-nevada.webp',
  currency: 'COP',
  variants: [coffeeVariant],
};

export class InMemoryProducts implements ProductRepository {
  readonly variants = new Map<string, ProductVariant>([[coffeeVariant.id, { ...coffeeVariant }]]);

  private product(): Product {
    return { ...coffee, variants: [...this.variants.values()] };
  }

  findAll() {
    return AsyncResult.from(ok([this.product()]));
  }

  findById(id: string) {
    return AsyncResult.from(ok(id === coffee.id ? this.product() : null));
  }

  findVariant(variantId: string) {
    const variant = this.variants.get(variantId);
    return AsyncResult.from(ok(variant ? { product: this.product(), variant } : null));
  }
}

export const TEST_FORTUNE = 'Las mejores ideas aparecen entre el primer y el segundo sorbo.';

export class InMemoryTransactions implements TransactionRepository {
  readonly items = new Map<string, Transaction>();
  readonly failing = new Set<'attachGatewayPayment' | 'finalize' | 'findStalePending'>();
  private readonly keys = new Map<string, string>();
  private sequence = 0;

  constructor(private readonly products: InMemoryProducts) {}

  createPending(draft: PendingTransactionDraft) {
    const variant = this.products.variants.get(draft.variantId);
    if (!variant || variant.stock < draft.quantity) {
      return AsyncResult.from(err(insufficientStock(draft.variantId)));
    }
    variant.stock -= draft.quantity;
    this.sequence += 1;
    const transaction: Transaction = {
      id: `0193f1a2-0000-7000-8000-00000000000${this.sequence}`,
      reference: draft.reference,
      productId: draft.productId,
      variantId: draft.variantId,
      productName: draft.productName,
      variantLabel: draft.variantLabel,
      quantity: draft.quantity,
      unitPriceInCents: draft.unitPriceInCents,
      productAmountInCents: draft.productAmountInCents,
      baseFeeInCents: draft.baseFeeInCents,
      deliveryFeeInCents: draft.deliveryFeeInCents,
      totalInCents: draft.totalInCents,
      currency: draft.currency,
      status: 'PENDING',
      statusMessage: null,
      gatewayTransactionId: null,
      cardBrand: null,
      cardLastFour: null,
      deliveryStatus: 'PENDING',
      fortune: TEST_FORTUNE,
      createdAt: new Date('2026-12-16T12:00:00Z'),
      finalizedAt: null,
    };
    this.items.set(transaction.id, transaction);
    if (draft.idempotencyKey) this.keys.set(draft.idempotencyKey, transaction.id);
    return AsyncResult.from(ok(transaction));
  }

  findById(id: string) {
    return AsyncResult.from(ok(this.items.get(id) ?? null));
  }

  findByReference(reference: string) {
    const found = [...this.items.values()].find((item) => item.reference === reference);
    return AsyncResult.from(ok(found ?? null));
  }

  findStalePending(createdBefore: Date, limit: number) {
    if (this.failing.has('findStalePending')) {
      return AsyncResult.from(
        err<Transaction[], ReturnType<typeof persistenceError>>(persistenceError()),
      );
    }
    const stale = [...this.items.values()]
      .filter((item) => item.status === 'PENDING' && item.createdAt < createdBefore)
      .slice(0, limit);
    return AsyncResult.from(ok(stale));
  }

  findByIdempotencyKey(key: string) {
    const id = this.keys.get(key);
    return AsyncResult.from(ok(id ? (this.items.get(id) ?? null) : null));
  }

  attachGatewayPayment(id: string, attachment: GatewayAttachment) {
    const current = this.items.get(id);
    if (current && (current.status !== 'PENDING' || current.gatewayTransactionId)) {
      return this.update(id, {});
    }
    if (this.failing.has('attachGatewayPayment')) {
      return AsyncResult.from(
        err<Transaction, ReturnType<typeof persistenceError>>(persistenceError()),
      );
    }
    return this.update(id, attachment);
  }

  finalize(id: string, outcome: TransactionOutcome) {
    if (this.failing.has('finalize')) {
      return AsyncResult.from(
        err<Transaction, ReturnType<typeof persistenceError>>(persistenceError()),
      );
    }
    const current = this.items.get(id);
    if (!current || current.status !== 'PENDING') return this.update(id, {});
    if (outcome.status !== 'APPROVED') {
      const variant = this.products.variants.get(current.variantId);
      if (variant) variant.stock += current.quantity;
    }
    return this.update(id, {
      ...outcome,
      deliveryStatus: outcome.status === 'APPROVED' ? 'ASSIGNED' : 'CANCELLED',
      finalizedAt: new Date('2026-12-16T12:00:05Z'),
    });
  }

  private update(id: string, changes: Partial<Transaction>) {
    const current = this.items.get(id);
    if (!current) throw new Error(`Unknown transaction ${id}`);
    const next = { ...current, ...changes };
    this.items.set(id, next);
    return AsyncResult.from(ok(next));
  }
}

type GatewayReply = AsyncResult<GatewayPayment, PaymentGatewayError>;

export class FakeGateway implements PaymentGateway {
  readonly requests: CardPaymentRequest[] = [];
  createReply: () => GatewayReply = () => FakeGateway.payment('PENDING');
  getReply: () => GatewayReply = () => FakeGateway.payment('APPROVED');
  byReferenceReply: () => AsyncResult<GatewayPayment | null, PaymentGatewayError> = () =>
    AsyncResult.from(ok(null));
  acceptanceReply: () => AsyncResult<AcceptanceTokens, PaymentGatewayError> = () =>
    AsyncResult.from(
      ok({
        acceptanceToken: 'acc',
        acceptancePermalink: 'https://terms.test',
        personalDataAuthToken: 'pda',
        personalDataAuthPermalink: 'https://data.test',
      }),
    );

  static payment(
    status: GatewayPayment['status'],
    overrides: Partial<GatewayPayment> = {},
  ): GatewayReply {
    return AsyncResult.from(
      ok({
        id: 'gw-1',
        reference: 'ORD-TEST',
        amountInCents: 10_800_000,
        currency: 'COP',
        status,
        statusMessage: null,
        cardBrand: 'VISA',
        cardLastFour: '4242',
        ...overrides,
      }),
    );
  }

  static failure(code: PaymentGatewayError['code']): GatewayReply {
    return AsyncResult.from(err({ code, message: `${code} message` } as PaymentGatewayError));
  }

  getAcceptanceTokens() {
    return this.acceptanceReply();
  }

  createCardPayment(request: CardPaymentRequest) {
    this.requests.push(request);
    return this.createReply();
  }

  getPayment(_id: string) {
    return this.getReply();
  }

  findPaymentByReference(_reference: string) {
    return this.byReferenceReply();
  }
}

export const checkoutFees = { baseFeeInCents: 200_000, deliveryFeeInCents: 1_000_000 };

export const checkoutRequest: CreateTransactionRequest = {
  variantId: coffeeVariant.id,
  quantity: 2,
  customer: { fullName: 'Yesid Hernandez', email: 'yesid@example.com', phoneNumber: '3001234567' },
  delivery: {
    addressLine1: 'Calle 10 # 20-30',
    municipalityCode: '63001',
    phoneNumber: '3001234567',
  },
  payment: {
    cardToken: 'tok_test_123',
    installments: 1,
    acceptanceToken: 'acc',
    personalDataAuthToken: 'pda',
  },
};

export function checkoutWorld() {
  const products = new InMemoryProducts();
  const transactions = new InMemoryTransactions(products);
  const gateway = new FakeGateway();
  const createTransaction = new CreateTransactionUseCase(
    products,
    transactions,
    gateway,
    checkoutFees,
    () => 'ORD-TEST',
  );
  const stock = () => products.variants.get(coffeeVariant.id)?.stock;
  return { products, transactions, gateway, createTransaction, stock };
}
