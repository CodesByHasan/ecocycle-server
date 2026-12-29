# EcoCycle — Smart Waste Collection & Recycling Platform (Server)

REST API for EcoCycle: waste categories, service areas, collection requests, payments, recycling records, notifications, dashboard statistics and the AI waste assistant, with role-based access for Admin, Operator and Customer.

- **Live API:** https://ecocycle-server-taupe.vercel.app
- **Live site:** https://ecocycle-client-five.vercel.app
- **Client repo:** https://github.com/CodesByHasan/ecocycle-client

## Tech stack

Node.js, Express.js, TypeScript, MongoDB with Mongoose, Zod validation, Stripe (Checkout + webhooks, BDT), Google Gemini, Cloudinary image uploads.

## Authentication and authorization

Authentication is issued by the client's Better Auth setup. This API verifies the `Authorization: Bearer <token>` JWT against the Better Auth JWKS endpoint (`BETTER_AUTH_JWKS_URL`, issuer/audience `BETTER_AUTH_URL`), then loads the live user from MongoDB so deactivated accounts are rejected immediately. Role middleware guards every protected route, and Customer/Operator queries are scoped to their own records.

## Business rules worth knowing

- Request workflow: `REQUESTED → APPROVED → SCHEDULED → COLLECTED → AWAITING_PAYMENT → PAID → COMPLETED`, plus `REJECTED` / `CANCELLED` before collection (Admin reject/cancel, Customer cancel). The operator records actual weights (`COLLECTED`), then confirms the final fee (`AWAITING_PAYMENT`). Status transitions are atomic, so competing updates cannot both succeed.
- Prices are snapshotted onto each request. The final fee is calculated here as **Σ(actual weight × saved price per kg)**; clients cannot supply prices, fees or statuses.
- Payments are only marked `PAID` after server-side verification (signature-verified Stripe webhook and/or re-retrieving the Checkout session from Stripe, with amount/currency/metadata checked against the saved payment). Unique indexes guarantee at most one successful payment per request; failed/cancelled payments can be retried. Minimum service charge: Stripe rejects checkouts below its minimum, so a calculated final fee under ৳70 is charged at the ৳70 minimum service charge for online payment (`MIN_CHECKOUT_AMOUNT_BDT`, same pattern as the instructor's parcel-pro). The request keeps its calculated `finalFee`; the payment record stores the amount actually charged.
- Recycling records validate `recyclable + non-recyclable = actual collected weight`, use only `PENDING` / `PROCESSED`, and a request can complete only when every category is processed.
- Dashboard statistics use MongoDB aggregation pipelines over real records (monthly requests/revenue, category totals, recycled vs non-recycled, area-wise and recycling-center performance, status distribution).
- Uploads are validated by size, MIME type and real image signature before going to Cloudinary.
- The Gemini assistant is grounded in live categories/service areas and instructed never to invent collection records, payments or statistics; it falls back to canned FAQ answers if no Gemini key is configured.

## Run locally

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the values.
3. `npm run dev` (API under `/api/v1`, health check at `/api/v1/health`)
4. Optional seed data: `npm run seed` / `npm run seed:demo`

For Stripe webhooks locally, run `stripe listen --forward-to localhost:<PORT>/api/v1/payments/stripe/webhook` and put the printed `whsec_...` value in `STRIPE_WEBHOOK_SECRET`.

## Environment variables

See `.env.example`: `DATABASE_URL` (including `/ecocycle`), `CORS_ORIGINS`, `BETTER_AUTH_URL` / `BETTER_AUTH_JWKS_URL`, `AUTH_INTERNAL_URL` / `AUTH_INTERNAL_SECRET`, `CLOUDINARY_*`, `GEMINI_API_KEY` / `GEMINI_MODEL`, `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET`, `WEB_URL`. Never commit real secrets.

## Tests

`npm test` runs the unit tests (fee calculation, request/payment/recycling validation, upload signatures, chat prompt/fallback, rate limiting). `npm run type-check` runs `tsc --noEmit`; `npm run build` compiles to `dist/`.
