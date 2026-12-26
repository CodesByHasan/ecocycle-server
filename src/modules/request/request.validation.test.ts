import assert from 'node:assert/strict';
import test from 'node:test';
import { collectSchema, createRequestSchema } from './request.validation';

const categoryId = '674e1234567890abcdef1234';
const areaId = '674e1234567890abcdef1235';

const validRequest = {
  items: [{ categoryId, estimatedWeightKg: 2 }],
  pickup: { address: 'House 1, Road 2', areaId, preferredDate: '2999-01-01', preferredTimeSlot: '08:00-12:00' },
};

test('createRequestSchema accepts a valid request', () => {
  assert.equal(createRequestSchema.safeParse(validRequest).success, true);
});

test('createRequestSchema rejects a client-supplied price', () => {
  const result = createRequestSchema.safeParse({ ...validRequest, items: [{ categoryId, estimatedWeightKg: 2, pricePerKg: 1 }] });
  assert.equal(result.success, false);
});

test('createRequestSchema rejects client-supplied fee, status and payment fields', () => {
  assert.equal(createRequestSchema.safeParse({ ...validRequest, estimatedFee: 1 }).success, false);
  assert.equal(createRequestSchema.safeParse({ ...validRequest, status: 'APPROVED' }).success, false);
  assert.equal(createRequestSchema.safeParse({ ...validRequest, paymentStatus: 'PAID' }).success, false);
});

test('createRequestSchema rejects duplicate categories and empty items', () => {
  const duplicate = { ...validRequest, items: [validRequest.items[0], validRequest.items[0]] };
  assert.equal(createRequestSchema.safeParse(duplicate).success, false);
  assert.equal(createRequestSchema.safeParse({ ...validRequest, items: [] }).success, false);
});

test('createRequestSchema rejects a past preferred date', () => {
  const result = createRequestSchema.safeParse({ ...validRequest, pickup: { ...validRequest.pickup, preferredDate: '2020-01-01' } });
  assert.equal(result.success, false);
});

test('collectSchema rejects a client-supplied final fee and zero weights', () => {
  assert.equal(collectSchema.safeParse({ items: [{ categoryId, actualWeightKg: 2 }], finalFee: 1 }).success, false);
  assert.equal(collectSchema.safeParse({ items: [{ categoryId, actualWeightKg: 0 }] }).success, false);
  assert.equal(collectSchema.safeParse({ items: [{ categoryId, actualWeightKg: 2 }] }).success, true);
});
