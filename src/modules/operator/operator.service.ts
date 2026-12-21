import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { createAuthUser } from '../../services/auth-internal.service';
import { AppError } from '../../utils/AppError';
import { MongoFilter, buildPagination, parseSort, searchRegex, skipFor } from '../../utils/pagination';
import { deleteAuthUserRecords, deleteUserSessions } from '../../utils/sessionCleanup';
import { roundWeight } from '../request/request.fee';
import { CollectionRequest } from '../request/request.model';
import { IUser } from '../user/user.interface';
import { User } from '../user/user.model';
import {
  CreateOperatorInput,
  ListOperatorsQuery,
  UpdateOperatorInput,
  UpdateOperatorStatusInput,
} from './operator.validation';

type UserDoc = IUser & { _id: Types.ObjectId };

const toResponse = (user: UserDoc) => ({
  _id: user._id.toString(),
  name: user.name,
  email: user.email,
  phone: user.phone ?? null,
  image: user.image ?? null,
  status: user.status,
  createdAt: user.createdAt ?? null,
});

const findOperator = async (id: string): Promise<UserDoc> => {
  const operator = await User.findOne({ _id: id, role: USER_ROLES.OPERATOR }).lean();
  if (!operator) throw new AppError(404, 'Operator not found', ERROR_CODES.NOT_FOUND);
  return operator as UserDoc;
};

const listOperators = async (query: ListOperatorsQuery) => {
  const filter: MongoFilter = { role: USER_ROLES.OPERATOR };
  if (query.status) filter.status = query.status;
  if (query.search) {
    const pattern = searchRegex(query.search);
    filter.$or = [{ name: pattern }, { email: pattern }, { phone: pattern }];
  }

  const [operators, total] = await Promise.all([
    User.find(filter).sort(parseSort(query.sort)).skip(skipFor(query)).limit(query.limit).lean(),
    User.countDocuments(filter),
  ]);

  return { data: operators.map((operator) => toResponse(operator as UserDoc)), pagination: buildPagination(query, total) };
};

/** Operator details plus collection statistics from their assigned requests. */
const getOperator = async (id: string) => {
  const operator = await findOperator(id);
  const operatorId = new Types.ObjectId(id);

  const [byStatus, weight] = await Promise.all([
    CollectionRequest.aggregate<{ _id: string; count: number }>([
      { $match: { operatorId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    CollectionRequest.aggregate<{ total: number }>([
      { $match: { operatorId, status: { $in: ['AWAITING_PAYMENT', 'PAID', 'COMPLETED'] } } },
      { $unwind: '$items' },
      { $group: { _id: null, total: { $sum: { $ifNull: ['$items.actualWeightKg', 0] } } } },
      { $project: { _id: 0, total: 1 } },
    ]),
  ]);

  const counts: Record<string, number> = {};
  byStatus.forEach((row) => {
    counts[row._id] = row.count;
  });

  return {
    ...toResponse(operator),
    stats: {
      totalAssigned: byStatus.reduce((sum, row) => sum + row.count, 0),
      byStatus: counts,
      totalCollectedKg: roundWeight(weight[0]?.total ?? 0),
    },
  };
};

const createOperator = async (input: CreateOperatorInput) => {
  if (await User.exists({ email: input.email })) {
    throw new AppError(409, 'Email is already registered', ERROR_CODES.DUPLICATE_RESOURCE, [
      { field: 'email', message: 'Email is already registered' },
    ]);
  }

  const { userId } = await createAuthUser(input);

  try {
    // Better Auth creates every account as CUSTOMER; only this admin-only path promotes it.
    const operator = await User.findByIdAndUpdate(
      userId,
      { $set: { role: USER_ROLES.OPERATOR, status: USER_STATUSES.ACTIVE, phone: input.phone } },
      { new: true }
    ).lean();

    if (!operator) throw new AppError(503, 'Operator account could not be finalised', ERROR_CODES.SERVICE_UNAVAILABLE);

    await deleteUserSessions(userId); // drop the auto-sign-in session created at sign-up
    return toResponse(operator as UserDoc);
  } catch (error) {
    await deleteAuthUserRecords(userId).catch(() => undefined); // roll back the half-created account
    throw error;
  }
};

const updateOperator = async (id: string, input: UpdateOperatorInput) => {
  await findOperator(id);
  const operator = await User.findByIdAndUpdate(id, { $set: input }, { new: true, runValidators: true }).lean();
  return toResponse(operator as UserDoc);
};

const updateStatus = async (id: string, input: UpdateOperatorStatusInput) => {
  await findOperator(id);
  const operator = await User.findByIdAndUpdate(id, { $set: { status: input.status } }, { new: true }).lean();

  // A deactivated operator is signed out immediately.
  if (input.status !== USER_STATUSES.ACTIVE) await deleteUserSessions(id);
  return toResponse(operator as UserDoc);
};

/** Deletes an operator with no records; one with existing requests is deactivated instead. */
const deleteOperator = async (id: string): Promise<{ deleted: boolean; deactivated: boolean }> => {
  await findOperator(id);

  if (await CollectionRequest.exists({ operatorId: new Types.ObjectId(id) })) {
    await User.updateOne({ _id: id }, { $set: { status: USER_STATUSES.INACTIVE } });
    await deleteUserSessions(id);
    return { deleted: false, deactivated: true };
  }

  await deleteAuthUserRecords(id);
  return { deleted: true, deactivated: false };
};

export const OperatorService = { listOperators, getOperator, createOperator, updateOperator, updateStatus, deleteOperator };
