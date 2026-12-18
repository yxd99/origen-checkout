import type { FormEvent } from 'react';
import { useState } from 'react';
import { Link, Navigate } from 'react-router';
import {
  DEPARTMENTS,
  MAX_INSTALLMENTS,
  calculateCheckoutTotal,
  detectCardBrand,
  municipalitiesOf,
  sanitizeCardNumber,
} from '@repo/shared';

import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../shared/ui/Alert';
import { Button } from '../../../shared/ui/Button';
import { CardBrandMark } from '../../../shared/ui/CardBrandMark';
import { SelectField, TextField } from '../../../shared/ui/Field';
import { ChevronLeft } from '../../../shared/ui/ChevronLeft';
import { LockIcon } from '../../../shared/ui/LockIcon';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { useGetProductQuery } from '../../catalog/api/products.api';
import { findVariant, variantLabel } from '../../catalog/model/variants';
import { useGetCheckoutConfigQuery } from '../api/checkout.api';
import type { CheckoutItem } from '../model/checkout.slice';
import { contactSaved } from '../model/checkout.slice';
import { cityName } from '../model/city';
import type { PaymentField, PaymentFormErrors, PaymentFormValues } from '../model/payment-form';
import {
  emptyPaymentForm,
  formatCardNumber,
  formatExpiry,
  toContactDetails,
  validatePaymentForm,
} from '../model/payment-form';
import { formatCop } from '../../../shared/lib/money';
import { CardPreview } from './CardPreview';
import { OrderTotals } from './OrderTotals';
import type { OrderSummary } from './SummaryDialog';
import { SummaryDialog } from './SummaryDialog';
import { PaymentStep, usePlaceOrder } from './usePlaceOrder';

const FIELD_ORDER: PaymentField[] = [
  'cardNumber',
  'cardHolder',
  'cardExpiry',
  'cardCvc',
  'installments',
  'fullName',
  'email',
  'phoneNumber',
  'addressLine1',
  'departmentCode',
  'municipalityCode',
];

const fieldId = (name: PaymentField) => `payment-${name}`;

const DEPARTMENT_OPTIONS = DEPARTMENTS.map(({ code, name }) => ({ value: code, label: name }));
const INSTALLMENT_OPTIONS = Array.from({ length: MAX_INSTALLMENTS }, (_, index) => ({
  value: String(index + 1),
  label: index === 0 ? '1 cuota' : `${index + 1} cuotas`,
}));

const SECTION =
  'flex min-w-0 flex-col gap-3.5 lg:gap-4 lg:rounded-lg lg:border lg:border-line lg:bg-surface lg:p-6';
const LEGEND = 'float-left mb-1 w-full font-display text-xl font-semibold lg:text-[1.375rem]';
const PAIR = 'grid gap-3.5 sm:grid-cols-2 lg:gap-4';

export function PaymentPage() {
  const item = useAppSelector((state) => state.checkout.item);
  const transactionId = useAppSelector((state) => state.checkout.transactionId);
  if (transactionId) return <Navigate to={`/estado/${transactionId}`} replace />;
  if (!item) return <Navigate to="/" replace />;
  return <PaymentCheckout item={item} />;
}

function PaymentCheckout({ item }: { item: CheckoutItem }) {
  const dispatch = useAppDispatch();
  const saved = useAppSelector((state) => state.checkout.contact);
  const productQuery = useGetProductQuery(item.productId);
  const configQuery = useGetCheckoutConfigQuery();
  const product = productQuery.data;
  const config = configQuery.data;
  const failed = Boolean(productQuery.error ?? configQuery.error);
  const retry = () => {
    if (productQuery.error) void productQuery.refetch();
    if (configQuery.error) void configQuery.refetch();
  };
  const placeOrder = usePlaceOrder(item);

  const [values, setValues] = useState<PaymentFormValues>({ ...emptyPaymentForm, ...saved });
  const [errors, setErrors] = useState<PaymentFormErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [payStep, setPayStep] = useState<PaymentStep | null>(null);
  const paying = payStep !== null;
  const [payError, setPayError] = useState<string | null>(null);

  const variant = product ? findVariant(product, item.variantId) : undefined;
  const municipalities = municipalitiesOf(values.departmentCode).map(({ code, name }) => ({
    value: code,
    label: name,
  }));
  const brand = detectCardBrand(values.cardNumber);
  const complete = FIELD_ORDER.every((name) => values[name].trim() !== '');
  const canReview = complete && !paying;

  const change = (patch: Partial<PaymentFormValues>) => {
    const next = { ...values, ...patch };
    setValues(next);
    if (submitted) setErrors(validatePaymentForm(next));
  };

  const bind = (name: PaymentField) => ({
    id: fieldId(name),
    name,
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => change({ [name]: event.target.value }),
  });

  const review = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (paying) return;
    setSubmitted(true);
    const found = validatePaymentForm(values);
    setErrors(found);
    const first = FIELD_ORDER.find((name) => found[name]);
    if (first) {
      document.getElementById(fieldId(first))?.focus();
      return;
    }
    dispatch(contactSaved(toContactDetails(values)));
    setPayError(null);
    setReviewing(true);
  };

  const pay = async () => {
    setPayStep(PaymentStep.Card);
    setPayError(null);
    const failure = await placeOrder(values, setPayStep);
    setPayStep(null);
    if (failure) setPayError(failure);
  };

  const summary: OrderSummary | null =
    product && variant && config
      ? {
          productName: product.name,
          variantLabel: variantLabel(variant),
          quantity: item.quantity,
          unitPriceInCents: variant.priceInCents,
          ...calculateCheckoutTotal({
            unitPriceInCents: variant.priceInCents,
            quantity: item.quantity,
            baseFeeInCents: config.baseFeeInCents,
            deliveryFeeInCents: config.deliveryFeeInCents,
          }),
          recipient: values.fullName.trim(),
          email: values.email.trim().toLowerCase(),
          phoneNumber: values.phoneNumber.trim(),
          address: [values.addressLine1, values.addressLine2]
            .map((line) => line.trim())
            .filter(Boolean)
            .join(', '),
          city: cityName(values.municipalityCode),
          cardBrand: brand,
          cardLastFour: sanitizeCardNumber(values.cardNumber).slice(-4),
          installments: Number(values.installments),
          acceptancePermalink: config.acceptancePermalink,
          personalDataAuthPermalink: config.personalDataAuthPermalink,
        }
      : null;

  const productLine = summary
    ? [summary.productName, summary.variantLabel].filter(Boolean).join(' · ')
    : '';

  return (
    <div className="flex flex-col gap-6">
      <CheckoutSteps backTo={`/productos/${item.productId}`} />

      {payError && !reviewing && <Alert title={payError} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-8">
        <form id="payment-form" noValidate onSubmit={review} className="flex flex-col gap-6">
          <OrderBrief
            summary={summary}
            imageUrl={product?.imageUrl}
            failed={failed}
            onRetry={retry}
          />

          <fieldset className={SECTION}>
            <legend className={LEGEND}>Tarjeta de crédito</legend>
            <div className="flex flex-wrap items-start gap-4 lg:gap-6">
              <CardPreview
                number={values.cardNumber}
                holder={values.cardHolder}
                expiry={values.cardExpiry}
                brand={brand}
                className="w-full lg:w-80 lg:flex-none"
              />
              <div className="flex min-w-0 flex-[1_1_18rem] flex-col gap-3.5 lg:gap-4">
                <TextField
                  {...bind('cardNumber')}
                  label="Número de la tarjeta"
                  inputMode="numeric"
                  autoComplete="cc-number"
                  maxLength={23}
                  enterKeyHint="next"
                  className="font-mono tracking-[0.04em]"
                  adornment={<CardBrandMark brand={brand} />}
                  onChange={(event) => change({ cardNumber: formatCardNumber(event.target.value) })}
                />
                <TextField
                  {...bind('cardHolder')}
                  label="Nombre como aparece en la tarjeta"
                  autoComplete="cc-name"
                  autoCapitalize="characters"
                  enterKeyHint="next"
                />
              </div>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
              <TextField
                {...bind('cardExpiry')}
                label="Vencimiento (MM/AA)"
                inputMode="numeric"
                autoComplete="cc-exp"
                placeholder="MM/AA"
                maxLength={5}
                enterKeyHint="next"
                onChange={(event) => change({ cardExpiry: formatExpiry(event.target.value) })}
              />
              <TextField
                {...bind('cardCvc')}
                label="CVC"
                hint="3 dígitos al respaldo"
                inputMode="numeric"
                autoComplete="cc-csc"
                maxLength={3}
                enterKeyHint="next"
              />
              <SelectField
                {...bind('installments')}
                label="Cuotas"
                hint="Pagos mensuales de la compra"
                autoComplete="off"
                options={INSTALLMENT_OPTIONS}
                fieldClassName="sm:col-span-2 lg:col-span-1"
              />
            </div>
            <p className="text-sm text-muted">Aceptamos VISA y Mastercard.</p>
          </fieldset>

          <fieldset className={SECTION}>
            <legend className={LEGEND}>Datos de entrega</legend>
            <div className={PAIR}>
              <TextField
                {...bind('fullName')}
                label="Nombre completo"
                autoComplete="name"
                enterKeyHint="next"
              />
              <TextField
                {...bind('email')}
                label="Correo electrónico"
                type="email"
                autoComplete="email"
                enterKeyHint="next"
              />
            </div>
            <div className={PAIR}>
              <TextField
                {...bind('phoneNumber')}
                label="Celular o teléfono fijo"
                placeholder="3001234567"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                enterKeyHint="next"
              />
              <TextField
                {...bind('addressLine1')}
                label="Dirección"
                autoComplete="shipping street-address"
                placeholder="Calle 21 # 14-30, apto 302"
                enterKeyHint="next"
              />
            </div>
            <div className={PAIR}>
              <SelectField
                {...bind('departmentCode')}
                label="Departamento"
                autoComplete="shipping address-level1"
                placeholder="Elija un departamento"
                options={DEPARTMENT_OPTIONS}
                onChange={(event) =>
                  change({ departmentCode: event.target.value, municipalityCode: '' })
                }
              />
              <SelectField
                {...bind('municipalityCode')}
                label="Ciudad o municipio"
                autoComplete="shipping address-level2"
                placeholder={
                  values.departmentCode ? 'Elija una ciudad' : 'Primero elija el departamento'
                }
                options={municipalities}
                disabled={!values.departmentCode}
              />
            </div>
          </fieldset>

          {summary && (
            <div className="flex flex-col gap-2 lg:hidden">
              <Button type="submit" disabled={!canReview} className="w-full">
                {paying
                  ? 'Procesando pago…'
                  : `Revisar pedido · ${formatCop(summary.totalInCents)}`}
              </Button>
              <SecurePaymentNote />
            </div>
          )}
        </form>

        <OrderPanel
          paying={paying}
          canReview={canReview}
          summary={summary}
          imageUrl={product?.imageUrl}
          failed={failed}
          onRetry={retry}
        />
      </div>

      {reviewing && summary && (
        <SummaryDialog
          summary={summary}
          productLine={productLine}
          step={payStep}
          error={payError}
          onPay={() => void pay()}
          onClose={() => setReviewing(false)}
        />
      )}
    </div>
  );
}

function SecurePaymentNote() {
  return (
    <p className="text-center text-xs leading-normal text-balance text-muted lg:text-[0.8125rem]">
      <LockIcon className="mr-1.5 inline size-3.5 align-[-0.125rem]" />
      Pago seguro con tarjeta. No guardamos los datos de su tarjeta.
    </p>
  );
}

function CheckoutSteps({ backTo }: { backTo: string }) {
  return (
    <nav aria-label="Pasos de la compra" className="flex min-h-11 items-center gap-2">
      <Link
        to={backTo}
        aria-label="Volver al producto"
        className="-ml-2 flex min-h-11 items-center gap-1 rounded-m px-2 font-medium no-underline"
      >
        <ChevronLeft />
        <span className="hidden lg:inline">Producto</span>
      </Link>
      <div className="flex flex-col lg:hidden">
        <h1 className="font-body text-[0.9375rem] font-semibold tracking-normal">Pago y entrega</h1>
        <span className="text-xs text-muted">Paso 1 de 2</span>
      </div>
      <ol className="ml-auto hidden gap-4 text-sm lg:flex">
        <li aria-current="step" className="font-semibold text-accent">
          1. Pago y entrega
        </li>
        <li className="text-muted">2. Resumen</li>
      </ol>
    </nav>
  );
}

interface OrderViewProps {
  summary: OrderSummary | null;
  paying?: boolean;
  canReview?: boolean;
  imageUrl: string | undefined;
  failed: boolean;
  onRetry: () => void;
}

interface LoadStateProps {
  failed: boolean;
  onRetry: () => void;
  className: string;
}

function LoadState({ failed, onRetry, className }: LoadStateProps) {
  return failed ? (
    <Alert
      title="No pudimos cargar su pedido."
      action={
        <Button variant="secondary" onClick={onRetry}>
          Reintentar
        </Button>
      }
    />
  ) : (
    <Skeleton className={className} />
  );
}

const units = (quantity: number) => (quantity === 1 ? '1 unidad' : `${quantity} unidades`);

function OrderBrief({ summary, imageUrl, failed, onRetry }: OrderViewProps) {
  return (
    <div className="lg:hidden">
      {summary ? (
        <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3">
          <ProductImage
            src={imageUrl ?? ''}
            name={summary.productName}
            className="size-14 shrink-0 rounded-sm object-cover text-lg"
          />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-sm font-semibold">
              {[summary.productName, summary.variantLabel].filter(Boolean).join(' · ')}
            </span>
            <span className="text-[0.8125rem] text-muted">
              {units(summary.quantity)} · {formatCop(summary.productAmountInCents)}
            </span>
          </div>
        </div>
      ) : (
        <LoadState failed={failed} onRetry={onRetry} className="h-20" />
      )}
    </div>
  );
}

function OrderPanel({
  summary,
  paying = false,
  canReview = false,
  imageUrl,
  failed,
  onRetry,
}: OrderViewProps) {
  return (
    <section
      aria-labelledby="order-heading"
      className="hidden flex-col gap-4 rounded-lg border border-line bg-surface p-6 lg:sticky lg:top-6 lg:flex"
    >
      <h2 id="order-heading" className="text-xl">
        Su pedido
      </h2>
      {summary ? (
        <>
          <div className="flex items-center gap-3">
            <ProductImage
              src={imageUrl ?? ''}
              name={summary.productName}
              className="size-14 shrink-0 rounded-sm object-cover text-lg"
            />
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-[0.9375rem] font-semibold">{summary.productName}</p>
              <p className="text-[0.8125rem] text-muted">
                {[summary.variantLabel, units(summary.quantity)].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <OrderTotals
            unitPriceInCents={summary.unitPriceInCents}
            quantity={summary.quantity}
            baseFeeInCents={summary.baseFeeInCents}
            deliveryFeeInCents={summary.deliveryFeeInCents}
          />
          <Button type="submit" form="payment-form" disabled={!canReview} className="w-full">
            {paying ? 'Procesando pago…' : 'Revisar pedido'}
          </Button>
          <SecurePaymentNote />
        </>
      ) : (
        <LoadState failed={failed} onRetry={onRetry} className="h-40" />
      )}
    </section>
  );
}
