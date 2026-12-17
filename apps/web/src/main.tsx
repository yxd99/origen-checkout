import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/inter';
import '@fontsource/jetbrains-mono/500.css';
import './styles/app.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { createBrowserRouter, RouterProvider } from 'react-router';

import {
  followPurchases,
  loadCheckout,
  loadPurchases,
  persistCheckout,
  persistPurchases,
} from './app/persistence';
import { routes } from './app/routes';
import { makeStore } from './app/store';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const checkout = loadCheckout(sessionStorage);
const purchases = loadPurchases(localStorage);
const store = makeStore({
  ...(checkout && { checkout }),
  ...(purchases && { purchases }),
});
persistCheckout(store, sessionStorage);
persistPurchases(store, localStorage);
followPurchases(store, localStorage, window);

createRoot(root).render(
  <StrictMode>
    <Provider store={store}>
      <RouterProvider router={createBrowserRouter(routes)} />
    </Provider>
  </StrictMode>,
);
