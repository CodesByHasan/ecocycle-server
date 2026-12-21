import crypto from 'node:crypto';
import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { UserRole } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { todayInDhaka } from '../../utils/date';
import { MongoFilter, buildPagination, parseSort, searchRegex, skipFor } from '../../utils/pagination';
import { User } from '../user/user.model';
import { RequestStatus } from './request.constants';
import { roundWeight } from './request.fee';
import { ICollectionRequest, IStatusHistory } from './request.interface';
import { CollectionRequest } from './request.model';

export type RequestDoc = ICollectionRequest & { _id: Types.ObjectId };
export interface Actor {
  id: string;
  role: UserRole;
}

interface UserLite {
  _id: string;
  name: string;
  phone: string | null;
  email: string | null;
}

/** ECO-YYMMDD-XXXXXX. Uniqueness is guaranteed by the unique index; callers retry on collision. */
export const generateRequestNumber = (): string =>
  `ECO-${todayInDhaka().replace(/-/g, '').slice(2)}-${crypto.randomInt(100000, 1000000)}`;

export const isDuplicateRequestNumber = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { code?: number }).code === 11000 &&
  Boolean((error as { keyPattern?: Record<string, unknown> }).keyPattern?.requestNumber);

interface HistoryEntryInput {
  status: RequestStatus;
  actor: Actor | null;
  note?: string;
}

export const historyEntry = ({ status, actor, note }: HistoryEntryInput, at: Date = new Date()): IStatusHistory => ({
  status,
  at,
  byUserId: actor ? new Types.ObjectId(actor.id) : null,
  byRole: actor ? actor.role : 'SYSTEM',
  note: note ?? null,
});

interface TransitionInput {
  /** Id plus ownership (customerId / operatorId): another user's request is simply "not found". */
  filter: MongoFilter;
  from: readonly RequestStatus[];
  set: Record<string, unknown>;
  entries: HistoryEntryInput[];
}

/**
 * The single place where a request changes status. The status check is part of the
 * update filter, so two competing changes can never both succeed.
 */
export const transitionRequest = async ({ filter, from, set, entries }: TransitionInput): Promise<RequestDoc> => {
  const now = new Date();
  const updated = await CollectionRequest.findOneAndUpdate(
    { ...filter, status: { $in: from } },
    { $set: set, $push: { statusHistory: { $each: entries.map((entry) => historyEntry(entry, now)) } } } as never,
    { new: true }
  ).lean();

  if (updated) return updated as unknown as RequestDoc;

  if (!(await CollectionRequest.exists(filter))) {
    throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  }
  throw new AppError(409, 'This request can no longer be changed from its current status', ERROR_CODES.INVALID_TRANSITION);
};

export const loadUsersMap = async (ids: Types.ObjectId[]): Promise<Map<string, UserLite>> => {
  const unique = [...new Set(ids.map((id) => id.toString()))];
  if (unique.length === 0) return new Map();

  const users = await User.find({ _id: { $in: unique } }).select('name phone email').lean();
  return new Map(
    users.map((user) => [user._id.toString(), { _id: user._id.toString(), name: user.name, phone: user.phone ?? null, email: user.email }])
  );
};

const sumKg = (items: ICollectionRequest['items'], field: 'estimatedWeightKg' | 'actualWeightKg'): number | null => {
  if (field === 'actualWeightKg' && items.some((item) => item.actualWeightKg === null)) return null;
  return roundWeight(items.reduce((sum, item) => sum + (item[field] ?? 0), 0));
};

export const toListItem = (doc: RequestDoc, users: Map<string, UserLite>) => ({
  _id: doc._id.toString(),
  requestNumber: doc.requestNumber,
  status: doc.status,
  paymentStatus: doc.paymentStatus,
  customer: { name: doc.customerName, phone: doc.customerPhone },
  operator: doc.operatorId
    ? { _id: doc.operatorId.toString(), name: users.get(doc.operatorId.toString())?.name ?? 'Unknown operator' }
    : null,
  categories: doc.items.map((item) => item.categoryName),
  totalEstimatedKg: sumKg(doc.items, 'estimatedWeightKg') ?? 0,
  totalActualKg: sumKg(doc.items, 'actualWeightKg'),
  estimatedFee: doc.estimatedFee,
  finalFee: doc.finalFee,
  pickup: {
    address: doc.pickup.address,
    areaName: doc.pickup.areaName,
    city: doc.pickup.city,
    preferredDate: doc.pickup.preferredDate,
    preferredTimeSlot: doc.pickup.preferredTimeSlot,
  },
  schedule: doc.schedule ?? null,
  createdAt: doc.createdAt ?? null,
});

export const presentDetail = async (doc: RequestDoc) => {
  const users = await loadUsersMap([doc.customerId, ...(doc.operatorId ? [doc.operatorId] : [])]);
  const customer = users.get(doc.customerId.toString());
  const operator = doc.operatorId ? users.get(doc.operatorId.toString()) : null;

  return {
    ...toListItem(doc, users),
    customer: {
      _id: doc.customerId.toString(),
      name: doc.customerName,
      phone: doc.customerPhone,
      email: customer?.email ?? null,
    },
    operator: operator ?? null,
    items: doc.items.map((item) => ({
      categoryId: item.categoryId.toString(),
      categoryName: item.categoryName,
      pricePerKg: item.pricePerKg,
      estimatedWeightKg: item.estimatedWeightKg,
      actualWeightKg: item.actualWeightKg,
      description: item.description,
      imageUrl: item.imageUrl,
    })),
    pickup: {
      address: doc.pickup.address,
      areaId: doc.pickup.areaId.toString(),
      areaName: doc.pickup.areaName,
      city: doc.pickup.city,
      preferredDate: doc.pickup.preferredDate,
      preferredTimeSlot: doc.pickup.preferredTimeSlot,
      instructions: doc.pickup.instructions,
    },
    collectionDetails: doc.collectionDetails ?? null,
    paymentDetails: doc.paymentDetails
      ? { paidAt: doc.paymentDetails.paidAt, amount: doc.paymentDetails.amount }
      : null,
    recyclingDetails: doc.recyclingDetails
      ? {
          processedAt: doc.recyclingDetails.processedAt,
          recycledWeightKg: doc.recyclingDetails.recycledWeightKg,
          nonRecycledWeightKg: doc.recyclingDetails.nonRecycledWeightKg,
          centerId: doc.recyclingDetails.centerId ? doc.recyclingDetails.centerId.toString() : null,
          centerName: doc.recyclingDetails.centerName,
          notes: doc.recyclingDetails.notes,
        }
      : null,
    rejectionReason: doc.rejectionReason,
    statusHistory: doc.statusHistory.map((entry) => ({
      status: entry.status,
      at: entry.at,
      byRole: entry.byRole,
      note: entry.note,
    })),
    updatedAt: doc.updatedAt ?? null,
  };
};

interface BaseQuery {
  search?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
}

/** Shared search / status / date-range filter. `searchFields` are plain document paths. */
export const buildBaseFilter = (query: BaseQuery, searchFields: string[]): MongoFilter => {
  const filter: MongoFilter = {};
  if (query.status) filter.status = query.status;
  if (query.search) filter.$or = searchFields.map((field) => ({ [field]: searchRegex(query.search as string) }));

  if (query.fromDate || query.toDate) {
    filter.createdAt = {
      ...(query.fromDate ? { $gte: new Date(`${query.fromDate}T00:00:00+06:00`) } : {}),
      ...(query.toDate ? { $lte: new Date(`${query.toDate}T23:59:59.999+06:00`) } : {}),
    };
  }
  return filter;
};

export const paginateRequests = async (filter: MongoFilter, query: { page: number; limit: number; sort: string }) => {
  const [docs, total] = await Promise.all([
    CollectionRequest.find(filter).sort(parseSort(query.sort)).skip(skipFor(query)).limit(query.limit).lean(),
    CollectionRequest.countDocuments(filter),
  ]);

  const requests = docs as unknown as RequestDoc[];
  const users = await loadUsersMap(requests.flatMap((doc) => (doc.operatorId ? [doc.operatorId] : [])));

  return { data: requests.map((doc) => toListItem(doc, users)), pagination: buildPagination(query, total) };
};
