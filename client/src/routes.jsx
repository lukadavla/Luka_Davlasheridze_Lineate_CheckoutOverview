import { Layout } from './components/Layout.jsx';
import { CartPage } from './pages/CartPage.jsx';
import { CatalogPage } from './pages/CatalogPage.jsx';
import { CrashPage, NotFoundPage } from './pages/ErrorPages.jsx';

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
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
];
