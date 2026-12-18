import { Alert } from '../../../shared/ui/Alert';
import { Button } from '../../../shared/ui/Button';
import { Skeleton } from '../../../shared/ui/Skeleton';
import { useGetProductsQuery } from '../api/products.api';
import { ProductCard } from './ProductCard';

const GRID = 'grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4';

export function CatalogPage() {
  const { data: products, isLoading, isError, refetch } = useGetProductsQuery();

  return (
    <div className="flex flex-col gap-8">
      <div className="flex max-w-2xl flex-col gap-2">
        <h1 className="text-[clamp(2rem,1.25rem+2vw,3rem)] leading-[1.05]">
          Café de origen y métodos para prepararlo
        </h1>
        <p className="text-[1.0625rem] text-muted">
          Elija un producto y páguelo con tarjeta. Despachamos a domicilio.
        </p>
      </div>

      {isLoading && (
        <ul aria-busy="true" aria-label="Cargando productos" className={GRID}>
          {Array.from({ length: 6 }, (_, index) => (
            <li key={index}>
              <Skeleton className="h-72" />
            </li>
          ))}
        </ul>
      )}

      {isError && (
        <Alert
          title="No pudimos cargar los productos."
          action={<Button onClick={() => void refetch()}>Reintentar</Button>}
        >
          Revise su conexión e intente de nuevo.
        </Alert>
      )}

      {products?.length === 0 && (
        <p className="text-muted">Pronto tendremos productos disponibles.</p>
      )}

      {products && products.length > 0 && (
        <ul className={GRID}>
          {products.map((product) => (
            <li key={product.id} className="row-span-3 grid grid-rows-subgrid gap-2.5">
              <ProductCard product={product} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
