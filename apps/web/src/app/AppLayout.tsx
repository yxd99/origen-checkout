import { Link, Outlet } from 'react-router';

import { LockIcon } from '../shared/ui/LockIcon';
import { STORE_NAME } from './brand';

const CONTAINER = 'mx-auto w-full max-w-page px-4 sm:px-6';

export function AppLayout() {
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
          <Link
            to="/"
            className="font-display text-[1.375rem] font-bold text-ink no-underline hover:text-ink"
          >
            {STORE_NAME}
          </Link>
          <span className="flex items-center gap-2 text-sm text-muted">
            <LockIcon />
            Pago seguro con tarjeta
          </span>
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
