import { createApp } from './app.js';
import { config } from './config.js';
import { db } from './db.js';

const server = createApp().listen(config.port, (error) => {
  if (error) throw error;
  console.log(`API is listening on port ${config.port}`);
});

// Finish open requests before exiting, so no order is cut off halfway.
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => db.destroy()));
}
