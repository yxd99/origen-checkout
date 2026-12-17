import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/500.css';
import './styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router';

import {
  followPurchases,
  loadCheckout,
  loadPurchases,
  persistCheckout,
  persistPurchases,
} from './app/persistence';
import { routes } from './app/routes';
import { makeStore } from './app/store';
import { env } from './config/env';
import { createMonitoredRouter, startMonitoring } from './shared/lib/monitoring';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const rootOptions = startMonitoring({
  dsn: env.SENTRY_DSN,
  environment: import.meta.env.MODE,
  release: env.SENTRY_RELEASE,
  apiUrl: env.API_URL,
});

const checkout = loadCheckout(sessionStorage);
const purchases = loadPurchases(localStorage);
const store = makeStore({
  ...(checkout && { checkout }),
  ...(purchases && { purchases }),
});
persistCheckout(store, sessionStorage);
persistPurchases(store, localStorage);
followPurchases(store, localStorage, window);

createRoot(root, rootOptions).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={createMonitoredRouter(routes)} />
    </Provider>
  </StrictMode>,
);
