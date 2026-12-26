const PRODUCT_COLUMNS = {
  id: 'id',
  name: 'name',
  description: 'description',
  category: 'category',
  imageUrl: 'image_url',
  priceCents: 'price_cents',
  stock: 'stock',
};

export function listProducts(db) {
  return db('products').select(PRODUCT_COLUMNS).orderBy('id');
}

export function findProducts(db, ids) {
  return db('products').select(PRODUCT_COLUMNS).whereIn('id', ids).orderBy('id');
}

/**
 * Same as findProducts, but locks the rows until the transaction ends. Another order for the
 * same products waits here and then reads the stock that is left.
 * Rows are locked in id order, so two carts with the same products cannot deadlock.
 */
export function findProductsForUpdate(trx, ids) {
  return findProducts(trx, ids).forUpdate();
}

export function takeFromStock(trx, items) {
  return changeStock(trx, items, 'stock - ?');
}

export function returnToStock(trx, items) {
  return changeStock(trx, items, 'stock + ?');
}

async function changeStock(trx, items, expression) {
  for (const { productId, quantity } of items) {
    await trx('products')
      .where({ id: productId })
      .update({ stock: trx.raw(expression, [quantity]), updated_at: trx.fn.now() });
  }
}
