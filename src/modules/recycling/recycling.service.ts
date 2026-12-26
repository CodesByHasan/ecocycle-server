import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { MongoFilter } from '../../utils/pagination';
import { RecyclingCenter } from '../recycling-center/recycling-center.model';
import { NotificationService } from '../notification/notification.service';
import { roundWeight } from '../request/request.fee';
import { Actor, RequestDoc, buildBaseFilter, paginateRequests, presentDetail, transitionRequest } from '../request/request.helpers';
import { CollectionRequest } from '../request/request.model';
import { OwnListQuery } from '../request/request.validation';
import { RecyclingRecord } from './recycling.model';
import { RecyclingRecordInput } from './recycling.validation';

const RECYCLING_STATUSES = ['PAID', 'COMPLETED'];

/** Creates one PENDING record per category. Safe to call repeatedly. */
const ensureRecords = async (request: RequestDoc): Promise<void> => {
  await RecyclingRecord.bulkWrite(
    request.items.map((item) => ({
      updateOne: {
        filter: { requestId: request._id, categoryId: item.categoryId },
        update: {
          $setOnInsert: {
            requestNumber: request.requestNumber,
            operatorId: request.operatorId,
            categoryName: item.categoryName,
            actualWeightKg: item.actualWeightKg ?? 0,
            recyclableKg: null,
            nonRecyclableKg: null,
            centerId: null,
            centerName: null,
            notes: null,
            status: 'PENDING',
            processedAt: null,
            areaName: request.pickup.areaName,
            city: request.pickup.city,
          },
        },
        upsert: true,
      },
    })) as never
  );
};

const findOwn = async (operatorId: string, requestId: string): Promise<RequestDoc> => {
  const request = await CollectionRequest.findOne({ _id: requestId, operatorId }).lean();
  if (!request) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  return request as unknown as RequestDoc;
};

const list = async (operatorId: string, query: OwnListQuery) => {
  const filter: MongoFilter = {
    ...buildBaseFilter(query, ['requestNumber', 'customerName']),
    operatorId: new Types.ObjectId(operatorId),
  };
  filter.status = query.status
    ? RECYCLING_STATUSES.includes(query.status)
      ? query.status
      : { $in: [] }
    : { $in: RECYCLING_STATUSES };

  const result = await paginateRequests(filter, query);
  const ids = result.data.map((row) => new Types.ObjectId(row._id));

  const progress = await RecyclingRecord.aggregate<{ _id: Types.ObjectId; total: number; processed: number }>([
    { $match: { requestId: { $in: ids } } },
    { $group: { _id: '$requestId', total: { $sum: 1 }, processed: { $sum: { $cond: [{ $eq: ['$status', 'PROCESSED'] }, 1, 0] } } } },
  ]);
  const byRequest = new Map(progress.map((row) => [row._id.toString(), row]));

  return {
    ...result,
    data: result.data.map((row) => ({
      ...row,
      recycling: {
        processed: byRequest.get(row._id)?.processed ?? 0,
        total: byRequest.get(row._id)?.total ?? row.categories.length,
      },
    })),
  };
};

const detail = async (operatorId: string, requestId: string) => {
  const request = await findOwn(operatorId, requestId);
  if (!RECYCLING_STATUSES.includes(request.status)) {
    throw new AppError(409, 'Recycling opens after the request is paid', ERROR_CODES.INVALID_TRANSITION);
  }
  if (request.status === 'PAID') await ensureRecords(request);
  return presentDetail(request);
};

const listCenters = async () => {
  const centers = await RecyclingCenter.find({ isActive: true }).sort({ name: 1 }).lean();
  return centers.map((center) => ({ _id: center._id.toString(), name: center.name, city: center.city, address: center.address }));
};

const saveRecord = async (operatorId: string, requestId: string, categoryId: string, input: RecyclingRecordInput) => {
  const request = await findOwn(operatorId, requestId);

  if (request.status !== 'PAID') {
    throw new AppError(409, 'Recycling can only be recorded for a paid, unfinished request', ERROR_CODES.INVALID_TRANSITION);
  }

  const item = request.items.find((value) => value.categoryId.toString() === categoryId);
  if (!item) throw new AppError(404, 'Category not found on this request', ERROR_CODES.NOT_FOUND);

  const actual = item.actualWeightKg ?? 0;
  if (roundWeight(input.recyclableKg + input.nonRecyclableKg) !== roundWeight(actual)) {
    throw new AppError(400, 'Recyclable + non-recyclable weight must equal the collected weight', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'recyclableKg', message: `Recyclable + non-recyclable must equal ${actual} kg` },
    ]);
  }

  let center: { _id: Types.ObjectId; name: string } | null = null;
  if (input.centerId) {
    center = await RecyclingCenter.findOne({ _id: input.centerId, isActive: true }).select('name').lean();
    if (!center) {
      throw new AppError(400, 'Selected recycling center is not active', ERROR_CODES.VALIDATION_ERROR, [
        { field: 'centerId', message: 'Choose an active recycling center' },
      ]);
    }
  }

  await ensureRecords(request);

  await RecyclingRecord.updateOne(
    { requestId, categoryId },
    {
      $set: {
        recyclableKg: roundWeight(input.recyclableKg),
        nonRecyclableKg: roundWeight(input.nonRecyclableKg),
        centerId: center?._id ?? null,
        centerName: center?.name ?? null,
        notes: input.notes ?? null,
        status: 'PROCESSED',
        processedAt: new Date(),
      },
    }
  );

  return presentDetail(request);
};

const complete = async (operator: Actor, requestId: string) => {
  const request = await findOwn(operator.id, requestId);

  if (request.status !== 'PAID') {
    throw new AppError(409, 'Only a paid request can be completed', ERROR_CODES.INVALID_TRANSITION);
  }

  const processed = await RecyclingRecord.countDocuments({ requestId: request._id, status: 'PROCESSED' });
  if (processed !== request.items.length) {
    throw new AppError(400, 'Process every waste category before completing the request', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'items', message: `${request.items.length - processed} categor${request.items.length - processed === 1 ? 'y is' : 'ies are'} still pending` },
    ]);
  }

  const doc = await transitionRequest({
    filter: { _id: requestId, operatorId: operator.id },
    from: ['PAID'],
    set: { status: 'COMPLETED' },
    entries: [{ status: 'COMPLETED', actor: operator, note: 'Waste sorted and recycled' }],
  });

  await NotificationService.notifyUser(doc.customerId.toString(), {
    type: 'RECYCLING_COMPLETED',
    title: 'Recycling completed',
    message: `${doc.requestNumber} has been sorted and recycled. See the recycling summary.`,
    requestId: doc._id.toString(),
  });

  return presentDetail(doc);
};

export const RecyclingService = { ensureRecords, list, detail, listCenters, saveRecord, complete };
