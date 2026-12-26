export async function up(knex) {
  await knex.schema.createTable('products', (table) => {
    table.increments('id');
    table.text('slug').notNullable().unique();
    table.text('name').notNullable();
    table.text('description').notNullable();
    table.text('category').notNullable();
    table.text('image_url').notNullable();
    // Money is stored in whole cents, so sums are exact.
    table.integer('price_cents').notNullable();
    table.integer('stock').notNullable();
    table.timestamps(true, true);

    table.check('?? >= 0', ['price_cents'], 'products_price_not_negative');
    // Last line of defence against overselling. The order service checks stock first.
    table.check('?? >= 0', ['stock'], 'products_stock_not_negative');
  });
}

export async function down(knex) {
  await knex.schema.dropTable('products');
}
