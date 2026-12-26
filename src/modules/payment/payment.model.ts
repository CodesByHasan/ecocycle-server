import mongoose, { Schema, Types } from 'mongoose';

export const PAYMENT_PROVIDERS = ['STRIPE', 'NONE'] as const;
export const PAYMENT_ATTEMPT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'EXPIRED'] as const;
export type PaymentAttemptStatus = (typeof PAYMENT_ATTEMPT_STATUSES)[number];

export interface IPayment {
  _id?: Types.ObjectId;
  requestId: Types.ObjectId;
  requestNumber: string;
  customerId: Types.ObjectId;
  provider: (typeof PAYMENT_PROVIDERS)[number];
  sessionId: string | null;
  paymentIntentId: string | null;
  amount: number; // BDT
  currency: 'BDT';
  status: PaymentAttemptStatus;
  method: string | null;
  attemptNumber: number;
  paidAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    requestId: { type: Schema.Types.ObjectId, ref: 'CollectionRequest', required: true },
    requestNumber: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    provider: { type: String, enum: PAYMENT_PROVIDERS, required: true, default: 'STRIPE' },
    sessionId: { type: String, default: null },
    paymentIntentId: { type: String, default: null },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['BDT'], required: true, default: 'BDT' },
    status: { type: String, enum: PAYMENT_ATTEMPT_STATUSES, required: true, default: 'PENDING' },
    method: { type: String, default: null },
    attemptNumber: { type: Number, required: true, min: 1 },
    paidAt: { type: Date, default: null },
  },
  { collection: 'payments', timestamps: true }
);

// A Stripe session / payment intent can only ever belong to one payment record.
paymentSchema.index({ sessionId: 1 }, { unique: true, partialFilterExpression: { sessionId: { $type: 'string' } } });
paymentSchema.index({ paymentIntentId: 1 }, { unique: true, partialFilterExpression: { paymentIntentId: { $type: 'string' } } });
// Never two successful payments for the same request.
paymentSchema.index({ requestId: 1 }, { unique: true, partialFilterExpression: { status: 'PAID' } });
paymentSchema.index({ requestId: 1, status: 1, createdAt: -1 });
paymentSchema.index({ customerId: 1, createdAt: -1 });
paymentSchema.index({ status: 1, paidAt: -1 });

export const Payment = mongoose.model<IPayment>('Payment', paymentSchema);
