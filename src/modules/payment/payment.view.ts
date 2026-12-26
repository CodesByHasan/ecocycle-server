import { Types } from 'mongoose';
import { IPayment } from './payment.model';

export type PaymentDoc = IPayment & { _id: Types.ObjectId };

export const toPaymentView = (payment: PaymentDoc) => ({
  _id: payment._id.toString(),
  requestId: payment.requestId.toString(),
  requestNumber: payment.requestNumber,
  transactionId: payment.paymentIntentId ?? payment.sessionId ?? `NOFEE-${payment._id.toString().slice(-8).toUpperCase()}`,
  amount: payment.amount,
  currency: payment.currency,
  method: payment.method,
  status: payment.status,
  attemptNumber: payment.attemptNumber,
  paidAt: payment.paidAt,
  createdAt: payment.createdAt ?? null,
});
