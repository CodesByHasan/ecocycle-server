import { NextFunction, Request, RequestHandler, Response } from 'express';

type AsyncRequestHandler = (req: Request, res: Response, next: NextFunction) => Promise<void> | void;

/** Forwards rejected promises from async handlers to the Express error middleware. */
export const catchAsync = (fn: AsyncRequestHandler): RequestHandler => {
  return (req, res, next): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
