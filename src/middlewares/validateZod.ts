import { ZodType } from 'zod';
import { ErrorDetail } from '../utils/AppError';
import { InputValidator, ValidationResult } from './validateRequest';

/** Adapts a Zod schema to the validateRequest contract. */
export const zodValidator = <T>(schema: ZodType<T>): InputValidator<T> => {
  return (input: unknown): ValidationResult<T> => {
    const result = schema.safeParse(input);

    if (!result.success) {
      const details: ErrorDetail[] = result.error.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join('.') : 'body',
        message: issue.message,
      }));
      return { success: false, details };
    }

    return { success: true, data: result.data };
  };
};
