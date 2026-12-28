import { Types } from 'mongoose';
import { USER_ROLES } from '../../constants/roles';
import { lastMonths } from '../../utils/date';
import { MongoFilter } from '../../utils/pagination';
import { Payment } from '../payment/payment.model';
import { RecyclingRecord } from '../recycling/recycling.model';
import { COLLECTED_STATUSES, REQUEST_STATUSES, RequestStatus } from '../request/request.constants';
import { roundMoney, roundWeight } from '../request/request.fee';
import { RequestDoc, loadUsersMap, toListItem } from '../request/request.helpers';
import { CollectionRequest } from '../request/request.model';
import { User } from '../user/user.model';

const MONTHS = 6;
const TZ = 'Asia/Dhaka';

const monthOf = (field: string) => ({ $dateToString: { format: '%Y-%m', date: field, timezone: TZ } });
const since = (months: string[]) => new Date(`${months[0]}-01T00:00:00+06:00`);
const collected = [...COLLECTED_STATUSES];

interface StatusRow {
  _id: RequestStatus;
  count: number;
  kg: number;
}

/** One pass: request count and collected weight per status, for any ownership filter. */
const statusRows = (match: MongoFilter) =>
  CollectionRequest.aggregate<StatusRow>([
    { $match: match },
    { $addFields: { kg: { $sum: '$items.actualWeightKg' } } },
    { $group: { _id: '$status', count: { $sum: 1 }, kg: { $sum: '$kg' } } },
  ]);

const summarize = (rows: StatusRow[]) => {
  const count = (...statuses: RequestStatus[]) => rows.filter((row) => statuses.includes(row._id)).reduce((sum, row) => sum + row.count, 0);
  const kg = (...statuses: RequestStatus[]) => rows.filter((row) => statuses.includes(row._id)).reduce((sum, row) => sum + row.kg, 0);

  return {
    total: count(...REQUEST_STATUSES),
    pending: count('REQUESTED', 'APPROVED'),
    pendingApproval: count('REQUESTED'),
    newAssigned: count('APPROVED'),
    scheduled: count('SCHEDULED'),
    collected: count(...COLLECTED_STATUSES),
    completed: count('COMPLETED'),
    collectedKg: roundWeight(kg(...COLLECTED_STATUSES)),
  };
};

const monthlyRequests = (match: MongoFilter, months: string[]) =>
  CollectionRequest.aggregate<{ _id: string; requests: number }>([
    { $match: { ...match, createdAt: { $gte: since(months) } } },
    { $group: { _id: monthOf('$createdAt'), requests: { $sum: 1 } } },
  ]);

const categoryKg = async (match: MongoFilter) => {
  const rows = await CollectionRequest.aggregate<{ _id: string; value: number }>([
    { $match: { ...match, status: { $in: collected } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.categoryName', value: { $sum: { $ifNull: ['$items.actualWeightKg', 0] } } } },
    { $sort: { value: -1 } },
  ]);
  return rows.map((row) => ({ name: row._id, value: roundWeight(row.value) }));
};

const recentRequests = async (match: MongoFilter) => {
  const docs = (await CollectionRequest.find(match).sort({ createdAt: -1 }).limit(5).lean()) as unknown as RequestDoc[];
  const users = await loadUsersMap(docs.flatMap((doc) => (doc.operatorId ? [doc.operatorId] : [])));
  return docs.map((doc) => toListItem(doc, users));
};

const statusOverview = (rows: StatusRow[]) => rows.map((row) => ({ status: row._id, count: row.count }));

const getCustomerDashboard = async (customerId: string) => {
  const id = new Types.ObjectId(customerId);

  const [rows, paid, recent] = await Promise.all([
    statusRows({ customerId: id }),
    Payment.aggregate<{ total: number }>([
      { $match: { customerId: id, status: 'PAID' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    recentRequests({ customerId: id }),
  ]);

  const s = summarize(rows);
  return {
    cards: {
      totalRequests: s.total,
      pending: s.pending,
      scheduled: s.scheduled,
      completedCollections: s.collected,
      totalWasteKg: s.collectedKg,
      totalPaid: roundMoney(paid[0]?.total ?? 0),
    },
    statusOverview: statusOverview(rows),
    recent,
  };
};

const getOperatorDashboard = async (operatorId: string) => {
  const id = new Types.ObjectId(operatorId);
  const months = lastMonths(MONTHS);

  const [rows, monthly, categories] = await Promise.all([statusRows({ operatorId: id }), monthlyRequests({ operatorId: id }, months), categoryKg({ operatorId: id })]);
  const byMonth = new Map(monthly.map((row) => [row._id, row.requests]));
  const s = summarize(rows);

  return {
    cards: {
      totalAssigned: s.total,
      newAssigned: s.newAssigned,
      scheduled: s.scheduled,
      collected: s.collected,
      completed: s.completed,
      totalCollectedKg: s.collectedKg,
    },
    monthly: months.map((month) => ({ month, requests: byMonth.get(month) ?? 0 })),
    categories,
    statusOverview: statusOverview(rows),
  };
};

const getAdminDashboard = async () => {
  const months = lastMonths(MONTHS);

  const [rows, customers, operators, revenue, recycled, monthlyReq, monthlyRev, categories, areas, centers] = await Promise.all([
    statusRows({}),
    User.countDocuments({ role: USER_ROLES.CUSTOMER }),
    User.countDocuments({ role: USER_ROLES.OPERATOR }),
    Payment.aggregate<{ total: number }>([{ $match: { status: 'PAID' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    RecyclingRecord.aggregate<{ recyclable: number; nonRecyclable: number }>([
      { $match: { status: 'PROCESSED' } },
      { $group: { _id: null, recyclable: { $sum: '$recyclableKg' }, nonRecyclable: { $sum: '$nonRecyclableKg' } } },
    ]),
    monthlyRequests({}, months),
    Payment.aggregate<{ _id: string; revenue: number }>([
      { $match: { status: 'PAID', paidAt: { $gte: since(months) } } },
      { $group: { _id: monthOf('$paidAt'), revenue: { $sum: '$amount' } } },
    ]),
    categoryKg({}),
    CollectionRequest.aggregate<{ _id: { area: string; city: string }; requests: number; kg: number }>([
      { $addFields: { kg: { $sum: '$items.actualWeightKg' } } },
      { $group: { _id: { area: '$pickup.areaName', city: '$pickup.city' }, requests: { $sum: 1 }, kg: { $sum: '$kg' } } },
      { $sort: { requests: -1 } },
      { $limit: 8 },
    ]),
    RecyclingRecord.aggregate<{ _id: string; processedKg: number; recyclableKg: number; records: number }>([
      { $match: { status: 'PROCESSED', centerId: { $ne: null } } },
      { $group: { _id: '$centerName', processedKg: { $sum: '$actualWeightKg' }, recyclableKg: { $sum: '$recyclableKg' }, records: { $sum: 1 } } },
      { $sort: { processedKg: -1 } },
    ]),
  ]);

  const requestsByMonth = new Map(monthlyReq.map((row) => [row._id, row.requests]));
  const revenueByMonth = new Map(monthlyRev.map((row) => [row._id, row.revenue]));
  const s = summarize(rows);
  const recyclableKg = roundWeight(recycled[0]?.recyclable ?? 0);
  const nonRecyclableKg = roundWeight(recycled[0]?.nonRecyclable ?? 0);

  return {
    cards: {
      totalCustomers: customers,
      totalOperators: operators,
      totalRequests: s.total,
      pending: s.pendingApproval,
      scheduled: s.scheduled,
      completed: s.completed,
      totalWasteKg: s.collectedKg,
      totalRecycledKg: recyclableKg,
      totalRevenue: roundMoney(revenue[0]?.total ?? 0), // sum of PAID payments only
    },
    monthlyRequests: months.map((month) => ({ month, requests: requestsByMonth.get(month) ?? 0 })),
    monthlyRevenue: months.map((month) => ({ month, revenue: roundMoney(revenueByMonth.get(month) ?? 0) })),
    categories,
    recycling: [
      { name: 'Recyclable', value: recyclableKg },
      { name: 'Non-recyclable', value: nonRecyclableKg },
    ],
    statusDistribution: rows.map((row) => ({ name: row._id, value: row.count })),
    areaWise: areas.map((row) => ({ area: row._id.area, city: row._id.city, requests: row.requests, kg: roundWeight(row.kg) })),
    centers: centers.map((row) => ({
      name: row._id,
      processedKg: roundWeight(row.processedKg),
      recyclableKg: roundWeight(row.recyclableKg),
      records: row.records,
      rate: row.processedKg > 0 ? Math.round((row.recyclableKg / row.processedKg) * 1000) / 10 : 0,
    })),
  };
};

export const DashboardService = { getCustomerDashboard, getOperatorDashboard, getAdminDashboard };
