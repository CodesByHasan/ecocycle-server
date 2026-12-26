import assert from 'node:assert/strict';
import test from 'node:test';
import { lastMonths } from '../../utils/date';
import { recyclingRecordSchema } from './recycling.validation';

test('recycling record rejects negative weights and unknown fields', () => {
  assert.equal(recyclingRecordSchema.safeParse({ recyclableKg: -1, nonRecyclableKg: 1 }).success, false);
  assert.equal(recyclingRecordSchema.safeParse({ recyclableKg: 1, nonRecyclableKg: 1, status: 'PROCESSED' }).success, false);
  assert.equal(recyclingRecordSchema.safeParse({ recyclableKg: 15, nonRecyclableKg: 5 }).success, true);
});

test('lastMonths returns the window oldest first and crosses year boundaries', () => {
  assert.deepEqual(lastMonths(3, '2026-02-15'), ['2025-12', '2026-01', '2026-02']);
  assert.equal(lastMonths(6, '2026-12-26').at(-1), '2026-12');
});
