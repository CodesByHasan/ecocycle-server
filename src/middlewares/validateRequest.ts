import { NextFunction, Request, RequestHandler, Response } from 'express';
import { ERROR_CODES } from '../constants/errorCodes';
import { AppError, ErrorDetail } from '../utils/AppError';

export type ValidationResult<T = unknown> =
  | { success: true; data: T }
  | { success: false; details: ErrorDetail[] };

export type InputValidator<T = unknown> = (input: unknown) => ValidationResult<T> | Promise<ValidationResult<T>>;

export interface RequestValidators {
  params?: InputValidator;
  query?: InputValidator;
  body?: InputValidator;
}

/** Validates params/query/body and stores the parsed result on req.validated. */
export const validateRequest = (validators: RequestValidators): RequestHandler => {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const details: ErrorDetail[] = [];
    const validated: NonNullable<Request['validated']> = {};
    const parts: Array<keyof RequestValidators> = ['params', 'query', 'body'];

    for (const part of parts) {
      const validator = validators[part];
      if (!validator) continue;

      const result = await validator(req[part]);
      if (!result.success) {
        for (const issue of result.details) {
          const field = !issue.field
            ? part
            : issue.field.startsWith(`${part}.`) || issue.field === part
              ? issue.field
              : `${part}.${issue.field}`;
          details.push({ field, message: issue.message });
        }
      } else {
        validated[part] = result.data;
      }
    }

    if (details.length > 0) {
      next(new AppError(400, 'Validation failed', ERROR_CODES.VALIDATION_ERROR, details));
      return;
    }

    req.validated = validated;
    next();
  };
};
