import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { cartRouter } from './cart/cart.routes.js';
import { handleError, handleUnknownRoute } from './http/error-handler.js';
import { guestSession } from './http/guest-session.js';
import { serveClient } from './http/serve-client.js';
import { productsRouter } from './products/products.routes.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      // The app also runs over plain HTTP on localhost, where this rule would break it in Safari.
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  app.use('/api', express.json(), cookieParser(), guestSession);
  app.use('/api/products', productsRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api', handleUnknownRoute);

  app.use(serveClient());
  app.use(handleUnknownRoute);
  app.use(handleError);
  return app;
}
