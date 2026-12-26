export async function up(knex) {
  await knex.schema.createTable('order_items', (table) => {
    table.increments('id');
    table.uuid('order_id').notNullable().references('orders.id').onDelete('CASCADE');
    table.integer('product_id').notNullable().references('products.id').onDelete('RESTRICT');
    // Copied from the product, so later renames and price changes leave past orders alone.
    table.text('product_name').notNullable();
    table.integer('unit_price_cents').notNullable();
    table.integer('quantity').notNullable();
    table
      .specificType(
        'line_total_cents',
        'integer GENERATED ALWAYS AS (unit_price_cents * quantity) STORED',
      )
      .notNullable();

    table.unique(['order_id', 'product_id']);
    table.check('?? > 0', ['quantity'], 'order_items_quantity_positive');
  });
}

export async function down(knex) {
  await knex.schema.dropTable('order_items');
}
