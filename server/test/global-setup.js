import knex from 'knex';
import knexConfig from '../knexfile.js';

/** Creates the test database on the first run and brings its tables up to date. */
export default async function setup() {
  const testUrl = new URL(knexConfig.connection);
  const testName = testUrl.pathname.slice(1);
  const mainUrl = new URL(testUrl);
  mainUrl.pathname = testName.replace(/_test$/, '');

  const main = knex({ ...knexConfig, connection: mainUrl.href });
  try {
    const exists = await main('pg_database').where({ datname: testName }).first();
    if (!exists) await main.raw('CREATE DATABASE ??', [testName]);
  } catch (cause) {
    throw new Error(
      `Tests need Postgres, and ${mainUrl.host} did not answer. Start it with "npm run db:up".`,
      { cause },
    );
  } finally {
    await main.destroy();
  }

  const test = knex(knexConfig);
  await test.migrate.latest();
  await test.destroy();
}
