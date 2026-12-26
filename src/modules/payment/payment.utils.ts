export const toMinor = (amount: number): number => Math.round(amount * 100);

export interface SessionFacts {
  amountTotal: number | null;
  currency: string | null;
  requestId?: string;
  customerId?: string;
}

export interface PaymentFacts {
  amount: number;
  requestId: string;
  customerId: string;
}

/** A webhook can only settle a payment when amount, currency and metadata all match what we saved. */
export const sessionMatchesPayment = (session: SessionFacts, payment: PaymentFacts): boolean =>
  session.amountTotal === toMinor(payment.amount) &&
  session.currency?.toLowerCase() === 'bdt' &&
  session.requestId === payment.requestId &&
  session.customerId === payment.customerId;

export const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && (error as { code?: number }).code === 11000;
