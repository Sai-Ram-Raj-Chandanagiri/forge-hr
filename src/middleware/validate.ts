import type { Request, Response, NextFunction } from 'express';
import type { AnyZodObject, ZodError } from 'zod';
import { ValidationError } from '../errors/index.js';

export function validate(schema: AnyZodObject) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse({
      body: req.body,
      params: req.params,
      query: req.query,
    });

    if (!result.success) {
      const zodError: ZodError = result.error;
      const flattened = zodError.flatten();
      next(
        new ValidationError('Validation failed', {
          fieldErrors: flattened.fieldErrors,
          formErrors: flattened.formErrors,
        }),
      );
      return;
    }

    // Replace req fields with parsed (and potentially transformed) values
    const parsed = result.data as { body?: unknown; params?: unknown; query?: unknown };
    if (parsed.body !== undefined) req.body = parsed.body;
    if (parsed.params !== undefined) req.params = parsed.params as Record<string, string>;
    if (parsed.query !== undefined) req.query = parsed.query as Record<string, string>;

    next();
  };
}
