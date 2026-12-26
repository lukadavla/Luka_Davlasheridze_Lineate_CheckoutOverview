import { Router } from 'express';
import { db } from '../db.js';
import { listProducts } from './products.repository.js';

export const productsRouter = Router();

productsRouter.get('/', async (req, res) => {
  res.json(await listProducts(db));
});
