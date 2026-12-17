import { Link } from 'react-router';

import { Price } from '../../../shared/ui/Price';
import { ProductImage } from '../../../shared/ui/ProductImage';
import type { Product } from '../model/product';
import { presentationSummary } from '../model/product';
import { StockNote } from './StockNote';

export function ProductCard({ product }: { product: Product }) {
  const presentations = presentationSummary(product);

  return (
    <Link to={`/productos/${product.id}`} className="group block rounded-lg no-underline">
      <article className="flex h-full flex-col gap-2.5 rounded-lg border border-line bg-surface p-3 text-ink transition-colors group-hover:border-accent">
        <ProductImage
          src={product.imageUrl}
          name={product.name}
          className="aspect-square w-full rounded-m"
        />
        <h2 className="font-body text-base font-semibold tracking-normal">{product.name}</h2>
        <p className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
          <Price cents={product.fromPriceInCents} from={presentations !== null} />
          {presentations ? (
            <span className="text-[0.8125rem] text-muted">{presentations}</span>
          ) : (
            <StockNote units={product.totalStock} />
          )}
        </p>
      </article>
    </Link>
  );
}
