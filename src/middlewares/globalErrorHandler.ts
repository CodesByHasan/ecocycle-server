import { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import env from '../config/env';
import { ERROR_CODES } from '../constants/errorCodes';
import { AppError, ErrorDetail } from '../utils/AppError';

const globalErrorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let statusCode = 500;
  let message = 'Something went wrong. Please try again.';
  let code: string = ERROR_CODES.INTERNAL_ERROR;
  let details: ErrorDetail[] | undefined;

  if (error instanceof AppError) {
    ({ statusCode, message, code, details } = error);
  } else if (error instanceof ZodError) {
    statusCode = 400;
    message = 'Validation failed';
    code = ERROR_CODES.VALIDATION_ERROR;
    details = error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message }));
  } else if (error?.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON body';
    code = ERROR_CODES.VALIDATION_ERROR;
  } else if (error?.code === 11000) {
    statusCode = 409;
    message = 'A record with this value already exists';
    code = ERROR_CODES.DUPLICATE_RESOURCE;
  }

  if (statusCode >= 500) {
    console.error(`[${req.requestId ?? 'no-request-id'}]`, error);
  }

  res.status(statusCode).json({
    success: false,
    message,
    error: {
      code,
      requestId: req.requestId ?? 'unknown',
      ...(details ? { details } : {}),
    },
    ...(env.NODE_ENV === 'development' && statusCode >= 500 ? { stack: error?.stack } : {}),
  });
};

export default globalErrorHandler;
