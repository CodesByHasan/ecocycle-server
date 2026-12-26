import { Request, Response } from 'express';
import Stripe from 'stripe';
import env from '../../config/env';
import { catchAsync } from '../../utils/catchAsync';
import { getStripe, settleSession } from './payment.service';

/**
 * Stripe webhook. It is mounted with express.raw() BEFORE express.json(), because the signature is
 * calculated over the exact raw bytes. Settlement is idempotent, so duplicate and out-of-order
 * deliveries are harmless; a thrown error returns 500 so Stripe retries.
 */
export const stripeWebhookHandler = catchAsync(async (req: Request, res: Response): Promise<void> => {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET) {
    res.status(503).json({ success: false, message: 'Webhook is not configured' });
    return;
  }

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(req.body as Buffer, req.header('stripe-signature') ?? '', env.STRIPE_WEBHOOK_SECRET);
  } catch {
    res.status(400).json({ success: false, message: 'Invalid signature' });
    return;
  }

  const session = event.data.object as Stripe.Checkout.Session;

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await settleSession(session, 'PAID');
      break;
    case 'checkout.session.async_payment_failed':
      await settleSession(session, 'FAILED');
      break;
    case 'checkout.session.expired':
      await settleSession(session, 'EXPIRED');
      break;
    default:
      break;
  }

  res.status(200).json({ received: true });
});
