import { AppError } from './errors.js';

/** Returns the input checked and cleaned by a Zod schema, or throws a 400 that lists each problem. */
export function parse(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
  throw new AppError(400, 'VALIDATION_ERROR', 'Some of the data sent is not valid.', details);
}
