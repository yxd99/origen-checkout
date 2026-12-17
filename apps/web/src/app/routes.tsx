import type { RouteObject } from 'react-router';

import { CatalogPage } from '../features/catalog/ui/CatalogPage';
import { AppLayout } from './AppLayout';
import { NotFoundPage } from './NotFoundPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    Component: AppLayout,
    children: [
      { index: true, Component: CatalogPage },
      { path: '*', Component: NotFoundPage },
    ],
  },
];
