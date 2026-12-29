export async function up(knex) {
  await knex.schema.alterTable('orders', (table) => {
    // Tells a retry from a different request that reuses a key.
    table.text('request_hash');
    // For finding unpaid orders past their time.
    table.index(['status', 'created_at'], 'orders_status_created_at');
  });
}

export async function down(knex) {
  await knex.schema.alterTable('orders', (table) => {
    table.dropIndex(['status', 'created_at'], 'orders_status_created_at');
    table.dropColumn('request_hash');
  });
}
