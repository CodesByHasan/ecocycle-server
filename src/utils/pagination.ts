import { Response } from 'express';
import { z } from 'zod';

/** Loose Mongo filter used by list builders. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MongoFilter = Record<string, any>;

/** Spread into a list endpoint's query schema. */
export const paginationShape = {
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
};

export interface PageQuery {
  page: number;
  limit: number;
}

export interface Pagination extends PageQuery {
  total: number;
  totalPages: number;
}

export const skipFor = ({ page, limit }: PageQuery): number => (page - 1) * limit;

export const buildPagination = ({ page, limit }: PageQuery, total: number): Pagination => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive literal "contains" match; user input is never treated as a pattern. */
export const searchRegex = (value: string): RegExp => new RegExp(escapeRegex(value), 'i');

/** Case-insensitive exact match, used for duplicate-name checks. */
export const exactRegex = (value: string): RegExp => new RegExp(`^${escapeRegex(value)}$`, 'i');

/** "-createdAt" -> { createdAt: -1 }. Callers pass only enum-validated values. */
export const parseSort = (sort: string): Record<string, 1 | -1> => ({
  [sort.replace(/^-/, '')]: sort.startsWith('-') ? -1 : 1,
});

/** The envelope every paginated endpoint returns. */
export const sendPaginated = <T>(
  res: Response,
  message: string,
  result: { data: T[]; pagination: Pagination }
): void => {
  res.status(200).json({ success: true, message, ...result });
};
