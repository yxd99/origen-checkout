import { Link, Outlet, useMatch } from 'react-router';

import { ChevronLeft } from '../shared/ui/ChevronLeft';
import { Logo } from '../shared/ui/Logo';
import { ReceiptIcon } from '../shared/ui/ReceiptIcon';
import { STORE_NAME } from './brand';

const CONTAINER = 'mx-auto w-full max-w-page px-4 sm:px-6';

export function AppLayout() {
  const onPurchases = useMatch('/compras') !== null;

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only z-10 rounded-m bg-surface px-4 py-3 font-semibold focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
      >
        Ir al contenido
      </a>
      <header className="border-b border-line bg-surface">
        <div
          className={`${CONTAINER} flex min-h-16 flex-wrap items-center justify-between gap-4 py-2`}
        >
          <Link to="/" className="rounded-sm text-[1.625rem] leading-none no-underline">
            <Logo name={STORE_NAME} />
          </Link>
          <Link
            to={onPurchases ? '/' : '/compras'}
            className="flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium no-underline sm:text-[0.9375rem]"
          >
            {onPurchases ? (
              <>
                <ChevronLeft className="size-4" />
                Volver a la tienda
              </>
            ) : (
              <>
                <ReceiptIcon />
                Mis compras
              </>
            )}
          </Link>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className={`${CONTAINER} flex-1 py-8 sm:py-12`}>
        <Outlet />
      </main>
      <footer className="border-t border-line bg-surface">
        <div
          className={`${CONTAINER} flex flex-wrap justify-between gap-x-6 gap-y-2 py-6 text-sm text-muted`}
        >
          <p>Pagos con tarjeta procesados por la pasarela. No guardamos los datos de su tarjeta.</p>
        </div>
      </footer>
    </div>
  );
}
