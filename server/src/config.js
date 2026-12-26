import { existsSync } from 'node:fs';

const envFile = new URL('../../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

const {
  NODE_ENV = 'development',
  PORT = '3000',
  // Matches the "db" service in docker-compose.yml.
  DATABASE_URL = 'postgres://checkout:checkout@localhost:5433/checkout',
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
};
