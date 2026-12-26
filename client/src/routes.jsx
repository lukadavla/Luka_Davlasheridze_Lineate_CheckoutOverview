import { Layout } from './components/Layout.jsx';
import { CartPage } from './pages/CartPage.jsx';
import { CatalogPage } from './pages/CatalogPage.jsx';
import { CheckoutPage } from './pages/CheckoutPage.jsx';
import { CrashPage, NotFoundPage } from './pages/ErrorPages.jsx';
import { OrderPage } from './pages/OrderPage.jsx';
import { OrdersPage } from './pages/OrdersPage.jsx';

export const routes = [
  {
    element: <Layout />,
    children: [
      {
        // Placed inside the layout, so the header stays usable when a page crashes.
        errorElement: <CrashPage />,
        children: [
          { path: '/', element: <CatalogPage /> },
          { path: '/cart', element: <CartPage /> },
          { path: '/checkout', element: <CheckoutPage /> },
          { path: '/orders', element: <OrdersPage /> },
          { path: '/orders/:orderId', element: <OrderPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
