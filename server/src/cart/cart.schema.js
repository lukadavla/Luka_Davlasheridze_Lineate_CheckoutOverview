import { z } from 'zod';

/** The most of one product that one order can hold. */
export const MAX_QUANTITY = 20;

/** Only ids and quantities are read. Prices sent by a client are dropped here. */
export const itemsSchema = z
  .array(
    z.object({
      productId: z.int32().positive(),
      quantity: z.int().min(1).max(MAX_QUANTITY),
    }),
  )
  .min(1, 'The cart is empty.')
  .max(100)
  .refine((items) => new Set(items.map((item) => item.productId)).size === items.length, {
    error: 'Each product can be listed only once.',
  });

export const quoteSchema = z.object({ items: itemsSchema });
