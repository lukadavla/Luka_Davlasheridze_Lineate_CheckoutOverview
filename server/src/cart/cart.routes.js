import { Router } from 'express';
import { db } from '../db.js';
import { parse } from '../http/parse.js';
import { findProducts } from '../products/products.repository.js';
import { quoteSchema } from './cart.schema.js';
import { buildQuote } from './quote.js';

export const cartRouter = Router();

cartRouter.post('/quote', async (req, res) => {
  const { items } = parse(quoteSchema, req.body);
  const products = await findProducts(
    db,
    items.map((item) => item.productId),
  );
  res.json(buildQuote(items, products));
});
