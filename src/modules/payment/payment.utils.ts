export const toMinor = (amount: number): number => Math.round(amount * 100);

// Stripe rejects checkouts worth less than US$0.50, which a small collection fee can be.
export const MIN_CHECKOUT_AMOUNT_BDT = 70;

/** Amount actually charged online: the final fee, with the Stripe minimum as a floor. */
export const checkoutAmountBdt = (finalFeeBdt: number): number => Math.max(finalFeeBdt, MIN_CHECKOUT_AMOUNT_BDT);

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
