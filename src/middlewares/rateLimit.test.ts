import assert from 'node:assert/strict';
import test from 'node:test';
import { AppError } from '../utils/AppError';
import { createRateLimiter } from './rateLimit';

const hit = (limiter: ReturnType<typeof createRateLimiter>, id: string): unknown => {
  let result: unknown;
  limiter(
    { user: { id }, ip: '127.0.0.1' } as never,
    { setHeader: () => undefined } as never,
    ((error?: unknown) => {
      result = error;
    }) as never
  );
  return result;
};

test('allows requests up to the limit, then rejects with 429', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
  assert.equal(hit(limiter, 'u1'), undefined);
  assert.equal(hit(limiter, 'u1'), undefined);

  const blocked = hit(limiter, 'u1');
  assert.ok(blocked instanceof AppError);
  assert.equal(blocked.statusCode, 429);
});

test('limits each user separately', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 1 });
  assert.equal(hit(limiter, 'a'), undefined);
  assert.equal(hit(limiter, 'b'), undefined);
});
