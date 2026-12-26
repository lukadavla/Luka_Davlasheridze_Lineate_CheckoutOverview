import { z } from 'zod';
import { itemsSchema } from '../cart/cart.schema.js';
import { ORDER_STATUSES } from './order-status.js';

const requiredText = (message, maxLength = 200) =>
  z
    .string(message)
    .trim()
    .min(1, message)
    .max(maxLength)
    // The one character that Postgres refuses to store in text.
    .refine((text) => !text.includes('\0'), 'This text has a character that cannot be saved.');

export const placeOrderSchema = z.object({
  customer: z.object({
    name: requiredText('Enter your full name.'),
    email: requiredText('Enter your email address.').pipe(
      z.email('Enter an email address like name@example.com.'),
    ),
    address: requiredText('Enter your street address.'),
    city: requiredText('Enter your city.'),
    postalCode: requiredText('Enter your postal code.', 20),
    country: requiredText('Enter your country.'),
  }),
  items: itemsSchema,
  // The total the customer saw. It is compared with the real one, never charged.
  expectedTotalCents: z.int().nonnegative(),
});

export const placeOrderHeadersSchema = z.object({
  'idempotency-key': z
    .string('Send an Idempotency-Key header with a value that is unique to this order.')
    .min(8)
    .max(100),
});

export const changeStatusSchema = z.object({ status: z.enum(ORDER_STATUSES) });

export const orderIdSchema = z.uuid();
