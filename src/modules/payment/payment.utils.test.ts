import assert from 'node:assert/strict';
import test from 'node:test';
import { sessionMatchesPayment, toMinor } from './payment.utils';

const payment = { amount: 127.5, requestId: 'req1', customerId: 'cus1' };
const session = { amountTotal: 12750, currency: 'bdt', requestId: 'req1', customerId: 'cus1' };

test('toMinor converts BDT to paisa without drift', () => {
  assert.equal(toMinor(127.5), 12750);
  assert.equal(toMinor(0.1 + 0.2), 30);
});

test('a matching session is accepted', () => {
  assert.equal(sessionMatchesPayment(session, payment), true);
});

test('a changed amount, currency or metadata is rejected', () => {
  assert.equal(sessionMatchesPayment({ ...session, amountTotal: 100 }, payment), false);
  assert.equal(sessionMatchesPayment({ ...session, currency: 'usd' }, payment), false);
  assert.equal(sessionMatchesPayment({ ...session, requestId: 'other' }, payment), false);
  assert.equal(sessionMatchesPayment({ ...session, customerId: 'other' }, payment), false);
});
