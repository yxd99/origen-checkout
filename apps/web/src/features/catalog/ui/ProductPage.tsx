import { MAX_UNITS_PER_ORDER } from '@repo/shared';
import { Link, useNavigate, useParams } from 'react-router';

import { NotFoundPage } from '../../../app/NotFoundPage';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { Alert } from '../../../shared/ui/Alert';
import { Button } from '../../../shared/ui/Button';
import { ChoiceGroup } from '../../../shared/ui/ChoiceGroup';
import { Price } from '../../../shared/ui/Price';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { QuantityStepper } from '../../../shared/ui/QuantityStepper';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { useGetCheckoutConfigQuery } from '../../checkout/api/checkout.api';
import { itemSelected } from '../../checkout/model/checkout.slice';
import { OrderTotals } from '../../checkout/ui/OrderTotals';
import { useGetProductQuery } from '../api/products.api';
import type { Product, ProductVariant } from '../model/product';
import { defaultVariant, findVariant, optionGroups, selectOption } from '../model/variants';
import { StockNote } from './StockNote';

const isMissing = (error: unknown) =>
  typeof error === 'object' &&
  error !== null &&
  'status' in error &&
  (error.status === 404 || error.status === 400);

export function ProductPage() {
  const { productId = '' } = useParams();
  const { data: product, error, isLoading, refetch } = useGetProductQuery(productId);

  if (isLoading) {
    return (
      <div aria-busy="true" aria-label="Cargando producto" className="grid gap-8 md:grid-cols-2">
        <Skeleton className="aspect-square" />
        <Skeleton className="h-96" />
      </div>
    );
  }
  if (isMissing(error)) return <NotFoundPage />;
  if (!product) {
    return (
      <Alert
        title="No pudimos cargar el producto."
        action={<Button onClick={() => void refetch()}>Reintentar</Button>}
      >
        Revise su conexión e intente de nuevo.
      </Alert>
    );
  }
  return <ProductDetail product={product} />;
}

function ProductDetail({ product }: { product: Product }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const stored = useAppSelector((state) =>
    state.checkout.item?.productId === product.id ? state.checkout.item : null,
  );
  const config = useGetCheckoutConfigQuery();

  const variant = (stored && findVariant(product, stored.variantId)) ?? defaultVariant(product);
  if (!variant) return <NotFoundPage />;

  const maxUnits = Math.min(variant.stock, MAX_UNITS_PER_ORDER);
  const quantity = Math.max(1, Math.min(stored?.quantity ?? 1, maxUnits));
  const soldOut = variant.stock === 0;

  const choose = (next: ProductVariant, units: number) =>
    dispatch(
      itemSelected({
        productId: product.id,
        variantId: next.id,
        quantity: Math.max(1, Math.min(units, next.stock, MAX_UNITS_PER_ORDER)),
      }),
    );

  const pay = () => {
    choose(variant, quantity);
    void navigate('/pago');
  };

  return (
    <div className="flex flex-col gap-6">
      <Link to="/" className="self-start text-sm font-medium">
        ← Catálogo
      </Link>
      <div className="grid items-start gap-8 md:grid-cols-2 lg:gap-12">
        <ProductImage
          src={product.imageUrl}
          name={product.name}
          className="aspect-square w-full rounded-xl"
        />
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-3">
            <h1 className="text-[clamp(1.75rem,1.25rem+1.5vw,2.5rem)]">{product.name}</h1>
            <p className="text-muted">{product.description}</p>
          </div>

          {optionGroups(product).map((group) => (
            <ChoiceGroup
              key={group.name}
              legend={group.name}
              options={group.values}
              value={variant.options.find((option) => option.name === group.name)?.value}
              onChange={(value) =>
                choose(selectOption(product, variant, group.name, value), quantity)
              }
            />
          ))}

          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Price cents={variant.priceInCents} size="xl" />
            <StockNote units={variant.stock} className="text-sm" />
          </p>

          <QuantityStepper
            value={quantity}
            max={maxUnits}
            disabled={soldOut}
            onChange={(units) => choose(variant, units)}
          />

          <section
            aria-label="Resumen de la compra"
            className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5"
          >
            {config.data ? (
              <OrderTotals
                unitPriceInCents={variant.priceInCents}
                quantity={quantity}
                baseFeeInCents={config.data.baseFeeInCents}
                deliveryFeeInCents={config.data.deliveryFeeInCents}
              />
            ) : config.isError ? (
              <Alert
                title="No pudimos calcular el envío."
                action={
                  <Button variant="secondary" onClick={() => void config.refetch()}>
                    Reintentar
                  </Button>
                }
              />
            ) : (
              <Skeleton className="h-36" />
            )}
            <Button onClick={pay} disabled={soldOut || !config.data}>
              {soldOut ? 'Agotado' : 'Pagar con tarjeta'}
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
