import { config } from './src/config.js';

export default {
  client: 'pg',
  connection: config.databaseUrl,
  migrations: { directory: './migrations' },
  seeds: { directory: './seeds' },
};
