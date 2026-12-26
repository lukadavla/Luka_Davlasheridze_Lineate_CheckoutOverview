export async function up(knex) {
  await knex.schema.createTable('orders', (table) => {
    table.uuid('id').primary().defaultTo(knex.fn.uuid());
    // Short number for people to read. The id stays random so it cannot be guessed.
    table
      .specificType('number', 'integer GENERATED ALWAYS AS IDENTITY (START WITH 1001)')
      .notNullable()
      .unique();
    table.uuid('guest_id').notNullable();
    table.text('idempotency_key').notNullable();
    table
      .text('status')
      .notNullable()
      .defaultTo('pending')
      .checkIn(['pending', 'paid', 'shipped', 'delivered', 'cancelled'], 'orders_status_known');

    table.text('customer_name').notNullable();
    table.text('customer_email').notNullable();
    table.text('address').notNullable();
    table.text('city').notNullable();
    table.text('postal_code').notNullable();
    table.text('country').notNullable();

    table.integer('subtotal_cents').notNullable();
    table.integer('shipping_cents').notNullable();
    table.integer('tax_cents').notNullable();
    table.integer('total_cents').notNullable();
    table.timestamps(true, true);

    // One order per checkout attempt, even if the request arrives twice.
    table.unique(['guest_id', 'idempotency_key'], { indexName: 'orders_idempotency_key_unique' });
    table.check(
      '?? = ?? + ?? + ??',
      ['total_cents', 'subtotal_cents', 'shipping_cents', 'tax_cents'],
      'orders_total_adds_up',
    );
  });
}

export async function down(knex) {
  await knex.schema.dropTable('orders');
}
