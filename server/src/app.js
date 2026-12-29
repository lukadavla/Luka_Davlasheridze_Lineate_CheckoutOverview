import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { config } from './config.js';
import { cartRouter } from './cart/cart.routes.js';
import { handleError, handleUnknownRoute } from './http/error-handler.js';
import { guestSession } from './http/guest-session.js';
import { limitOrders } from './http/rate-limit.js';
import { serveClient } from './http/serve-client.js';
import { ordersRouter } from './orders/orders.routes.js';
import { productsRouter } from './products/products.routes.js';

export function createApp(settings = config) {
  const app = express();
  app.locals.settings = settings;
  app.set('trust proxy', settings.trustProxy);

  app.use(
    helmet({
      // The app also runs over plain HTTP on localhost, where this rule would break it in Safari.
      contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    }),
  );

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

  // Runs for every API call, not only for orders. A guest then has an id before checkout,
  // and a repeated order request is recognised as coming from the same guest.
  app.use('/api', express.json(), cookieParser(), guestSession);
  app.use('/api/products', productsRouter);
  app.use('/api/cart', cartRouter);
  app.post('/api/orders', limitOrders(settings.orderRateLimit));
  app.use('/api/orders', ordersRouter);
  app.use('/api', handleUnknownRoute);

  app.use(serveClient());
  app.use(handleUnknownRoute);
  app.use(handleError);
  return app;
}
