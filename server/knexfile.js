import { config } from './src/config.js';

export default {
  client: 'pg',
  connection: config.databaseUrl,
  migrations: { directory: `${import.meta.dirname}/migrations` },
  seeds: { directory: `${import.meta.dirname}/seeds` },
};
