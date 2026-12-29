import { existsSync } from 'node:fs';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const {
  NODE_ENV = 'development',
  PORT = '3000',
  // Matches the "db" service in docker-compose.yml.
  DATABASE_URL = 'postgres://checkout:checkout@localhost:5433/checkout',
  STAFF_TOKEN = '',
  DEMO_STORE_CONTROLS = String(NODE_ENV !== 'production'),
  ORDER_RATE_LIMIT = '20',
  UNPAID_ORDER_TTL_MINUTES = '30',
  TRUST_PROXY = '0',
} = process.env;

/** Tests wipe their tables, so they run in a database of their own: "<name>_test". */
function testDatabaseUrl(databaseUrl) {
  const url = new URL(databaseUrl);
  url.pathname += '_test';
  return url.href;
}

export const config = {
  port: Number(PORT),
  databaseUrl: NODE_ENV === 'test' ? testDatabaseUrl(DATABASE_URL) : DATABASE_URL,
  // Staff send it as "Authorization: Bearer <token>" to move orders along. Empty switches this off.
  staffToken: STAFF_TOKEN,
  // Lets guests play the store's part on their own orders. Never switch it on in a real store.
  demoStoreControls: DEMO_STORE_CONTROLS === 'true',
  // Order requests allowed from one address in 10 minutes.
  orderRateLimit: Number(ORDER_RATE_LIMIT),
  unpaidOrderTtlMinutes: Number(UNPAID_ORDER_TTL_MINUTES),
  // Number of reverse proxies in front of the app.
  trustProxy: Number(TRUST_PROXY),
};
