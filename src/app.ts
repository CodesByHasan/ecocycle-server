import cors, { CorsOptions } from 'cors';
import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import env from './config/env';
import { ERROR_CODES } from './constants/errorCodes';
import globalErrorHandler from './middlewares/globalErrorHandler';
import { notFoundHandler } from './middlewares/notFoundHandler';
import { requestIdMiddleware } from './middlewares/requestId';
import { stripeWebhookHandler } from './modules/payment/payment.webhook';
import router from './routes';
import { AppError } from './utils/AppError';
import { sendResponse } from './utils/sendResponse';

const app: Application = express();

const corsOptions: CorsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser clients (curl, server-to-server) and allow-listed origins only.
    if (!origin || env.CORS_ORIGINS.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(new AppError(403, 'Origin not allowed by CORS', ERROR_CODES.FORBIDDEN));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id', 'Idempotency-Key'],
};

if (env.TRUST_PROXY) app.set('trust proxy', 1);

app.use(requestIdMiddleware);
app.use(helmet());
app.use(cors(corsOptions));
// Stripe signs the exact raw body, so this must be mounted before express.json().
app.post('/api/v1/payments/stripe/webhook', express.raw({ type: 'application/json' }), stripeWebhookHandler);
app.use(express.json({ limit: '100kb' }));
app.use(express.urlencoded({ extended: true, limit: '100kb' }));

app.get('/', (_req: Request, res: Response) => {
  sendResponse(res, {
    statusCode: 200,
    message: 'EcoCycle API is running',
    data: { service: 'ecocycle-api', version: 'v1', environment: env.NODE_ENV },
  });
});

app.use('/api/v1', router);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
