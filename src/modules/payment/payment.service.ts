import Stripe from 'stripe';
import { Types } from 'mongoose';
import env from '../../config/env';
import { ERROR_CODES } from '../../constants/errorCodes';
import type { AuthenticatedUser } from '../../types/express';
import { AppError } from '../../utils/AppError';
import { NotificationService } from '../notification/notification.service';
import { RecyclingService } from '../recycling/recycling.service';
import { RequestDoc, historyEntry } from '../request/request.helpers';
import { CollectionRequest } from '../request/request.model';
import { IPayment, Payment, PaymentAttemptStatus } from './payment.model';
import { MIN_CHECKOUT_AMOUNT_BDT, checkoutAmountBdt, isDuplicateKeyError, sessionMatchesPayment, toMinor } from './payment.utils';
import { PaymentDoc, toPaymentView } from './payment.view';

export type SettleResult = 'settled' | 'noop' | 'unknown' | 'mismatch';
type Outcome = Exclude<PaymentAttemptStatus, 'PENDING'>;

/** Stripe requires expires_at to be at least 30 minutes from creation; keep a small buffer for clock skew/latency. */
const CHECKOUT_TTL_SECONDS = 30 * 60 + 60;

let stripeClient: Stripe | null = null;

export const getStripe = (): Stripe => {
  if (!env.STRIPE_SECRET_KEY) {
    throw new AppError(503, 'Payments are not configured', ERROR_CODES.SERVICE_UNAVAILABLE);
  }
  stripeClient ??= new Stripe(env.STRIPE_SECRET_KEY);
  return stripeClient;
};

export const isSessionPaid = (session: Stripe.Checkout.Session): boolean =>
  session.status === 'complete' && session.payment_status === 'paid';

const intentIdOf = (session: Stripe.Checkout.Session): string | null =>
  typeof session.payment_intent === 'string' ? session.payment_intent : (session.payment_intent?.id ?? null);

/** Gateway failures become a clean 502 instead of leaking provider errors. */
const gateway = async <T>(call: () => Promise<T>): Promise<T> => {
  try {
    return await call();
  } catch (error) {
    if (error instanceof AppError) throw error;
    // A below-minimum fee is a permanent, explainable failure — not a retryable outage.
    if ((error as { code?: string })?.code === 'amount_too_small') {
      throw new AppError(
        400,
        `This fee is below the ৳${MIN_CHECKOUT_AMOUNT_BDT} minimum for online payment. Please contact EcoCycle support to settle it.`,
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    console.error('Stripe call failed:', error instanceof Error ? error.message : error);
    throw new AppError(502, 'The payment provider is unavailable. Please try again.', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  }
};

/**
 * AWAITING_PAYMENT -> PAID. Conditional, so it only ever succeeds once. Called again on a replayed
 * webhook it repairs a request whose payment was saved but whose status update did not finish.
 */
const markRequestPaid = async (requestId: Types.ObjectId): Promise<SettleResult> => {
  const request = await CollectionRequest.findOneAndUpdate(
    { _id: requestId, status: 'AWAITING_PAYMENT' },
    {
      $set: { status: 'PAID', paymentStatus: 'PAID' },
      $push: { statusHistory: historyEntry({ status: 'PAID', actor: null, note: 'Payment verified' }) },
    } as never,
    { new: true }
  ).lean();

  if (!request) return 'noop';

  const doc = request as unknown as RequestDoc;
  await RecyclingService.ensureRecords(doc);

  const payload = {
    type: 'PAYMENT_COMPLETED' as const,
    title: 'Payment completed',
    message: `Payment for ${doc.requestNumber} was verified.`,
    requestId: doc._id.toString(),
  };
  await Promise.all([
    NotificationService.notifyUser(doc.customerId.toString(), payload),
    NotificationService.notifyAdmins(payload),
    doc.operatorId ? NotificationService.notifyUser(doc.operatorId.toString(), payload) : Promise.resolve(),
  ]);

  return 'settled';
};

const settleUnpaid = async (payment: PaymentDoc, outcome: Exclude<Outcome, 'PAID'>): Promise<SettleResult> => {
  const updated = await Payment.findOneAndUpdate({ _id: payment._id, status: 'PENDING' }, { $set: { status: outcome } });
  if (!updated) return 'noop';

  // The customer can retry. A request that is already PAID is never touched.
  await CollectionRequest.updateOne(
    { _id: payment.requestId, status: 'AWAITING_PAYMENT', paymentStatus: 'PENDING' },
    { $set: { paymentStatus: 'FAILED' } }
  );
  return 'settled';
};

/**
 * The only way a payment becomes PAID. `session` must come from Stripe (a signature-verified webhook
 * or a server-side retrieve), never from browser input.
 */
export const settleSession = async (session: Stripe.Checkout.Session, outcome: Outcome): Promise<SettleResult> => {
  const payment = (await Payment.findOne({ sessionId: session.id }).lean()) as PaymentDoc | null;
  if (!payment) {
    console.warn(`Stripe session ${session.id} has no payment record; ignored`);
    return 'unknown';
  }

  if (outcome !== 'PAID') return settleUnpaid(payment, outcome);
  if (!isSessionPaid(session)) return 'noop';

  const matches = sessionMatchesPayment(
    {
      amountTotal: session.amount_total,
      currency: session.currency,
      requestId: session.metadata?.requestId,
      customerId: session.metadata?.customerId,
    },
    { amount: payment.amount, requestId: payment.requestId.toString(), customerId: payment.customerId.toString() }
  );

  if (!matches) {
    console.error(`Stripe session ${session.id} does not match the saved payment; not marked paid`);
    return 'mismatch';
  }

  if (payment.status !== 'PAID') {
    try {
      // A late verified success (even after a failed/expired local attempt) is honoured,
      // while the unique PAID-per-request index still guarantees only one successful payment.
      const claimed = await Payment.findOneAndUpdate(
        { _id: payment._id, status: { $ne: 'PAID' } },
        { $set: { status: 'PAID', paidAt: new Date(), paymentIntentId: intentIdOf(session), method: session.payment_method_types?.[0] ?? 'card' } }
      );
      if (!claimed && !(await Payment.exists({ _id: payment._id, status: 'PAID' }))) return 'noop';
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        console.error(`A paid payment already exists for request ${payment.requestId}; duplicate ignored`);
        // Repair a half-finished settlement whose PAID payment was saved but request update did not finish.
        if (await Payment.exists({ requestId: payment.requestId, status: 'PAID' })) {
          return markRequestPaid(payment.requestId);
        }
        return 'noop';
      }
      throw error;
    }
  }

  return markRequestPaid(payment.requestId);
};

const settleZeroFee = async (request: RequestDoc): Promise<void> => {
  const attemptNumber = (await Payment.countDocuments({ requestId: request._id })) + 1;

  try {
    await Payment.create({
      requestId: request._id,
      requestNumber: request.requestNumber,
      customerId: request.customerId,
      provider: 'NONE',
      amount: 0,
      status: 'PAID',
      method: 'NONE',
      attemptNumber,
      paidAt: new Date(),
    } satisfies Partial<IPayment>);
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error;
  }

  await markRequestPaid(request._id);
};

/** Reuses an unfinished Checkout Session so one request never has two payable sessions. */
const resumeOpenAttempt = async (requestId: Types.ObjectId): Promise<{ url: string | null; paid: boolean } | null> => {
  const open = await Payment.findOne({ requestId, status: 'PENDING', provider: 'STRIPE' }).sort({ createdAt: -1 }).lean();
  if (!open?.sessionId) return null;

  let session = await gateway(() => getStripe().checkout.sessions.retrieve(open.sessionId as string));

  if (session.status === 'open') {
    if (session.url) {
      // Repair a request left UNPAID/FAILED after the checkout session was created.
      await CollectionRequest.updateOne(
        { _id: requestId, status: 'AWAITING_PAYMENT', paymentStatus: { $in: ['UNPAID', 'FAILED'] } },
        { $set: { paymentStatus: 'PENDING' } }
      );
      return { url: session.url, paid: false };
    }
    session = await gateway(() => getStripe().checkout.sessions.expire(session.id));
  }

  if (isSessionPaid(session)) {
    const result = await settleSession(session, 'PAID');
    if (result === 'mismatch' || result === 'unknown') {
      throw new AppError(502, 'The previous payment could not be verified. Please contact support.', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
    }
    const paid = Boolean(await Payment.exists({ requestId, status: 'PAID' }));
    if (paid) return { url: null, paid: true };
    return null;
  }

  if (session.status === 'complete') {
    // An asynchronous payment method is still being confirmed; never open a second payable session.
    throw new AppError(409, 'Your previous payment is still being confirmed. Please check your payment history.', ERROR_CODES.INVALID_TRANSITION);
  }

  await settleSession(session, 'EXPIRED');
  return null;
};

const initiateCheckout = async (customer: AuthenticatedUser, requestId: string): Promise<{ url: string | null; paid: boolean }> => {
  const found = await CollectionRequest.findOne({ _id: requestId, customerId: customer.id }).lean();
  if (!found) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);

  const request = found as unknown as RequestDoc;

  if (request.status === 'PAID' || request.status === 'COMPLETED') {
    throw new AppError(409, 'This request is already paid', ERROR_CODES.PAYMENT_ALREADY_PAID);
  }
  if (request.status !== 'AWAITING_PAYMENT' || request.finalFee === null) {
    throw new AppError(409, 'This request is not ready for payment', ERROR_CODES.INVALID_TRANSITION);
  }

  // A PAID payment with the request still AWAITING_PAYMENT is a half-finished settlement: repair it,
  // never create a second charge for the same request.
  if (await Payment.exists({ requestId: request._id, status: 'PAID' })) {
    await markRequestPaid(request._id);
    return { url: null, paid: true };
  }

  if (request.finalFee === 0) {
    await settleZeroFee(request);
    return { url: null, paid: true };
  }

  // Stripe rejects checkouts below its minimum, so a small final fee is charged
  // at the minimum online payment instead of failing as amount_too_small.
  const amount = checkoutAmountBdt(request.finalFee);

  const resumed = await resumeOpenAttempt(request._id);
  if (resumed) return resumed;

  const id = request._id.toString();
  const amountMinor = toMinor(amount);
  const attemptNumber = (await Payment.countDocuments({ requestId: request._id })) + 1;
  const metadata = { requestId: id, customerId: customer.id, requestNumber: request.requestNumber };

  const session = await gateway(() =>
    getStripe().checkout.sessions.create(
      {
        mode: 'payment',
        line_items: [
          {
            quantity: 1,
            price_data: { currency: 'bdt', unit_amount: amountMinor, product_data: { name: `Waste collection ${request.requestNumber}` } },
          },
        ],
        metadata,
        payment_intent_data: { metadata },
        client_reference_id: id,
        customer_email: customer.email,
        success_url: `${env.WEB_URL}/dashboard/payments/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${env.WEB_URL}/dashboard/payments/cancelled?request_id=${id}`,
        expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_TTL_SECONDS,
      },
      // Concurrent clicks for the same attempt receive the same session.
      { idempotencyKey: `checkout:${id}:${attemptNumber}:${amountMinor}` }
    )
  );

  if (!session.url) {
    throw new AppError(502, 'The payment provider did not return a checkout page. Please try again.', ERROR_CODES.PAYMENT_GATEWAY_ERROR);
  }

  try {
    await Payment.create({
      requestId: request._id,
      requestNumber: request.requestNumber,
      customerId: request.customerId,
      provider: 'STRIPE',
      sessionId: session.id,
      amount,
      status: 'PENDING',
      attemptNumber,
    });
  } catch (error) {
    if (!isDuplicateKeyError(error)) throw error; // the idempotent session was already recorded
  }

  await CollectionRequest.updateOne(
    { _id: request._id, status: 'AWAITING_PAYMENT', paymentStatus: { $in: ['UNPAID', 'FAILED'] } },
    { $set: { paymentStatus: 'PENDING' } }
  );

  return { url: session.url, paid: false };
};

const ownPaymentBySession = async (customerId: string, sessionId: string): Promise<PaymentDoc> => {
  const payment = await Payment.findOne({ sessionId, customerId }).lean();
  if (!payment) throw new AppError(404, 'Payment not found', ERROR_CODES.NOT_FOUND);
  return payment as PaymentDoc;
};

const getBySession = async (customerId: string, sessionId: string) => toPaymentView(await ownPaymentBySession(customerId, sessionId));

/** Asks Stripe for the truth. This is what the success page triggers; it never trusts the redirect. */
const verifySession = async (customerId: string, sessionId: string) => {
  const payment = await ownPaymentBySession(customerId, sessionId);

  if (payment.status === 'PAID') {
    // Repair a settlement that saved PAID on the payment but did not finish updating the request.
    await markRequestPaid(payment.requestId);
  } else if (payment.status === 'PENDING') {
    const session = await gateway(() => getStripe().checkout.sessions.retrieve(sessionId));
    if (isSessionPaid(session)) await settleSession(session, 'PAID');
    else if (session.status === 'expired') await settleSession(session, 'EXPIRED');
  }

  return toPaymentView(await ownPaymentBySession(customerId, sessionId));
};

/** The customer left Stripe Checkout: close the session so it cannot be paid later, then allow a retry. */
const abandonCheckout = async (customerId: string, requestId: string) => {
  const payment = (await Payment.findOne({ requestId, customerId, provider: 'STRIPE' }).sort({ createdAt: -1 }).lean()) as PaymentDoc | null;
  if (!payment?.sessionId) return null;

  if (payment.status === 'PAID') {
    await markRequestPaid(payment.requestId);
  } else if (payment.status === 'PENDING') {
    let session = await gateway(() => getStripe().checkout.sessions.retrieve(payment.sessionId as string));

    if (session.status === 'open') {
      try {
        session = await getStripe().checkout.sessions.expire(session.id);
      } catch (error) {
        if (error instanceof AppError) throw error;
        // It may have completed between retrieve and expire; re-check Stripe's truth before failing.
        session = await gateway(() => getStripe().checkout.sessions.retrieve(session.id));
      }
    }

    if (isSessionPaid(session)) await settleSession(session, 'PAID');
    else if (session.status !== 'complete') await settleSession(session, 'CANCELLED');
    // A complete-but-unpaid async payment must stay PENDING so its webhook can settle later.
  }

  return toPaymentView((await Payment.findById(payment._id).lean()) as PaymentDoc);
};

export const PaymentService = { initiateCheckout, verifySession, abandonCheckout, getBySession };
