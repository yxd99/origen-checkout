import type { RouteObject } from 'react-router';

import { CatalogPage } from '../features/catalog/ui/CatalogPage';
import { ProductPage } from '../features/catalog/ui/ProductPage';
import { PaymentPage } from '../features/checkout/ui/PaymentPage';
import { StatusPage } from '../features/checkout/ui/StatusPage';
import { PurchasesPage } from '../features/purchases/ui/PurchasesPage';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppLayout,
    children: [
      { index: true, Component: CatalogPage },
      { path: 'productos/:productId', Component: ProductPage },
      { path: 'pago', Component: PaymentPage },
      { path: 'estado/:transactionId', Component: StatusPage },
      { path: 'compras', Component: PurchasesPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
