import { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponsePayload<T> {
  statusCode: number;
  message: string;
  data: T;
  meta?: PaginationMeta & Record<string, unknown>;
}

/** Standard success envelope: { success, message, data, meta? }. */
export const sendResponse = <T>(res: Response, payload: ApiResponsePayload<T>): void => {
  const { statusCode, message, data, meta } = payload;
  res.status(statusCode).json({
    success: true,
    message,
    data,
    ...(meta !== undefined ? { meta } : {}),
  });
};
