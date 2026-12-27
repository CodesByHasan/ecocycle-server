/**
 * Creates complete demo data for reviewers: requests in every lifecycle stage, with payments and recycling.
 * Needs the base seed and the demo users first. Idempotent; `--reset` removes the demo data.
 */
import { Types } from 'mongoose';
import { connectDB, disconnectDB } from '../config/db';
import { USER_ROLES, type UserRole } from '../constants/roles';
import { Category } from '../modules/category/category.model';
import { Payment } from '../modules/payment/payment.model';
import { RecyclingCenter } from '../modules/recycling-center/recycling-center.model';
import { RecyclingRecord } from '../modules/recycling/recycling.model';
import { RequestStatus } from '../modules/request/request.constants';
import { calculateFee, roundWeight } from '../modules/request/request.fee';
import { CollectionRequest } from '../modules/request/request.model';
import { Area } from '../modules/area/area.model';
import { User } from '../modules/user/user.model';

const CUSTOMER_EMAIL = 'customer.demo@ecocycle.example';
const OPERATOR_EMAIL = 'operator.demo@ecocycle.example';
const DAY = 86_400_000;
const PATH = ['REQUESTED', 'APPROVED', 'SCHEDULED', 'COLLECTED', 'AWAITING_PAYMENT', 'PAID', 'COMPLETED'] as const;

interface Spec {
  key: string;
  status: (typeof PATH)[number];
  daysAgo: number;
  items: { category: string; estimated: number; actual: number }[];
}

const SPECS: Spec[] = [
  {
    key: '0001',
    status: 'COMPLETED',
    daysAgo: 80,
    items: [
      { category: 'Plastic', estimated: 10, actual: 12 },
      { category: 'Paper', estimated: 8, actual: 7.5 },
    ],
  },
  {
    key: '0002',
    status: 'COMPLETED',
    daysAgo: 45,
    items: [
      { category: 'Metal', estimated: 5, actual: 5 },
      { category: 'Glass', estimated: 6, actual: 6.5 },
    ],
  },
  {
    key: '0003',
    status: 'COMPLETED',
    daysAgo: 20,
    items: [
      { category: 'Plastic', estimated: 4, actual: 4.5 },
      { category: 'Electronics', estimated: 2, actual: 1.5 },
    ],
  },
  {
    key: '0004',
    status: 'PAID',
    daysAgo: 9,
    items: [
      { category: 'Paper', estimated: 12, actual: 11 },
      { category: 'Glass', estimated: 3, actual: 3 },
    ],
  },
  {
    key: '0005',
    status: 'AWAITING_PAYMENT',
    daysAgo: 6,
    items: [{ category: 'Metal', estimated: 7, actual: 8 }],
  },
  {
    key: '0006',
    status: 'SCHEDULED',
    daysAgo: 3,
    items: [{ category: 'Plastic', estimated: 6, actual: 0 }],
  },
  {
    key: '0007',
    status: 'APPROVED',
    daysAgo: 2,
    items: [{ category: 'Paper', estimated: 5, actual: 0 }],
  },
  {
    key: '0008',
    status: 'REQUESTED',
    daysAgo: 1,
    items: [
      { category: 'Glass', estimated: 4, actual: 0 },
      { category: 'Plastic', estimated: 2, actual: 0 },
    ],
  },
];

const dateOnly = (date: Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(date);

const run = async (): Promise<void> => {
  await connectDB();

  try {
    if (process.argv.includes('--reset')) {
      const filter = { requestNumber: /^ECO-DEMO-/ };
      const [requests] = await Promise.all([
        CollectionRequest.deleteMany(filter),
        Payment.deleteMany(filter),
        RecyclingRecord.deleteMany(filter),
      ]);
      console.log(`Removed ${requests.deletedCount} demo requests with their payments and recycling records.`);
      return;
    }

    const [customer, operator, admin, area, center, categories] = await Promise.all([
      User.findOne({ email: CUSTOMER_EMAIL }).lean(),
      User.findOne({ email: OPERATOR_EMAIL }).lean(),
      User.findOne({ role: USER_ROLES.ADMIN }).lean(),
      Area.findOne({ name: 'Khilgaon', city: 'Dhaka' }).lean(),
      RecyclingCenter.findOne({ isActive: true }).lean(),
      Category.find({ isActive: true }).lean(),
    ]);

    if (!customer || !operator || !admin || !area) {
      throw new Error('Run the base seed (npm run seed), the admin seed and the demo users seed first.');
    }

    const byName = new Map(categories.map((category) => [category.name, category]));
    let created = 0;

    for (const spec of SPECS) {
      const requestNumber = `ECO-DEMO-${spec.key}`;
      if (await CollectionRequest.exists({ requestNumber })) continue;

      const createdAt = new Date(Date.now() - spec.daysAgo * DAY);
      const stepIndex = PATH.indexOf(spec.status);
      const collected = stepIndex >= 3;
      const assigned = stepIndex >= 1;

      const items = spec.items.map((item) => {
        const category = byName.get(item.category);
        if (!category) throw new Error(`Category "${item.category}" is missing. Run the base seed.`);
        return {
          categoryId: category._id,
          categoryName: category.name,
          pricePerKg: category.pricePerKg,
          estimatedWeightKg: item.estimated,
          actualWeightKg: collected ? item.actual : null,
          description: null,
          imageUrl: null,
        };
      });

      const estimatedFee = calculateFee(
        items.map((i) => ({ pricePerKg: i.pricePerKg, weightKg: i.estimatedWeightKg }))
      );
      const finalFee = collected
        ? calculateFee(items.map((i) => ({ pricePerKg: i.pricePerKg, weightKg: i.actualWeightKg ?? 0 })))
        : null;
      const preferredDate = dateOnly(new Date(createdAt.getTime() + 3 * DAY));

      const actors: Record<string, { id: Types.ObjectId | null; role: UserRole | 'SYSTEM' }> = {
        REQUESTED: { id: customer._id, role: 'CUSTOMER' },
        APPROVED: { id: admin._id, role: 'ADMIN' },
        SCHEDULED: { id: operator._id, role: 'OPERATOR' },
        COLLECTED: { id: operator._id, role: 'OPERATOR' },
        AWAITING_PAYMENT: { id: operator._id, role: 'OPERATOR' },
        PAID: { id: null, role: 'SYSTEM' },
        COMPLETED: { id: operator._id, role: 'OPERATOR' },
      };

      const request = await CollectionRequest.create({
        requestNumber,
        customerId: customer._id,
        customerName: customer.name,
        customerPhone: customer.phone ?? null,
        items,
        pickup: {
          address: 'House 12, Road 4, Khilgaon, Dhaka',
          areaId: area._id,
          areaName: area.name,
          city: area.city,
          preferredDate,
          preferredTimeSlot: '08:00-12:00',
          instructions: 'Demo data',
        },
        status: spec.status,
        paymentStatus: stepIndex >= 5 ? 'PAID' : 'UNPAID',
        estimatedFee,
        finalFee,
        operatorId: assigned ? operator._id : null,
        schedule: stepIndex >= 2 ? { date: preferredDate, timeSlot: '08:00-12:00' } : null,
        collectionDetails: collected
          ? {
              collectedAt: new Date(createdAt.getTime() + 3 * DAY),
              notes: 'Collected and weighed on site',
              proofImageUrl: null,
            }
          : null,
        statusHistory: PATH.slice(0, stepIndex + 1).map((status, index) => ({
          status: status as RequestStatus,
          at: new Date(createdAt.getTime() + index * 6 * 3_600_000),
          byUserId: actors[status].id,
          byRole: actors[status].role,
          note: 'Demo data',
        })),
        createdAt,
      });

      if (stepIndex >= 5 && finalFee !== null) {
        const paidAt = new Date(createdAt.getTime() + 4 * DAY);
        await Payment.create({
          requestId: request._id,
          requestNumber,
          customerId: customer._id,
          provider: 'STRIPE',
          sessionId: `cs_test_demo_${spec.key}`,
          paymentIntentId: `pi_demo_${spec.key}`,
          amount: finalFee,
          status: 'PAID',
          method: 'card',
          attemptNumber: 1,
          paidAt,
          createdAt: paidAt,
        });

        await RecyclingRecord.insertMany(
          items.map((item) => {
            const actual = item.actualWeightKg ?? 0;
            const done = spec.status === 'COMPLETED';
            const recyclable = roundWeight(actual * 0.8);
            return {
              requestId: request._id,
              requestNumber,
              operatorId: operator._id,
              categoryId: item.categoryId,
              categoryName: item.categoryName,
              actualWeightKg: actual,
              recyclableKg: done ? recyclable : null,
              nonRecyclableKg: done ? roundWeight(actual - recyclable) : null,
              centerId: done ? (center?._id ?? null) : null,
              centerName: done ? (center?.name ?? null) : null,
              notes: null,
              status: done ? 'PROCESSED' : 'PENDING',
              processedAt: done ? new Date(paidAt.getTime() + DAY) : null,
              areaName: area.name,
              city: area.city,
            };
          })
        );
      }

      created += 1;
    }

    console.log(
      `Demo data ready: ${created} new request(s) created, ${SPECS.length - created} already existed.`
    );
  } finally {
    await disconnectDB();
  }
};

run().catch((error: unknown) => {
  console.error('Demo seed failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
