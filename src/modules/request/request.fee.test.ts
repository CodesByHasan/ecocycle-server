import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateFee } from './request.fee';

test('calculateFee sums weight x saved price across two categories', () => {
  // Plastic 4.5 kg x 15 = 67.5, Metal 2 kg x 30 = 60
  assert.equal(
    calculateFee([
      { pricePerKg: 15, weightKg: 4.5 },
      { pricePerKg: 30, weightKg: 2 },
    ]),
    127.5
  );
});

test('calculateFee avoids floating point drift', () => {
  assert.equal(calculateFee([{ pricePerKg: 0.1, weightKg: 3 }]), 0.3);
});

test('calculateFee returns 0 for no items', () => {
  assert.equal(calculateFee([]), 0);
});
