import { createApp } from './app.js';
import { config } from './config.js';
import { db } from './db.js';
import { expireUnpaidOrders } from './orders/orders.service.js';

const server = createApp().listen(config.port, (error) => {
  if (error) throw error;
  console.log(`API is listening on port ${config.port}`);
});

const expiry = setInterval(() => {
  expireUnpaidOrders(config.unpaidOrderTtlMinutes).catch((error) => console.error(error));
}, 60_000);

// Finish open requests before exiting, so no order is cut off halfway.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    clearInterval(expiry);
    server.close(() => db.destroy());
  });
}
