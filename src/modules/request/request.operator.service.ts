import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { NotificationService } from '../notification/notification.service';
import { RecyclingCenter } from '../recycling-center/recycling-center.model';
import { OPERATOR_COLLECTABLE, OPERATOR_RECYCLABLE, OPERATOR_SCHEDULABLE } from './request.constants';
import { calculateFee, roundWeight } from './request.fee';
import { Actor, RequestDoc, buildBaseFilter, paginateRequests, presentDetail, transitionRequest } from './request.helpers';
import { CollectionRequest } from './request.model';
import { CollectInput, OwnListQuery, RecycleRequestInput, ScheduleInput } from './request.validation';

/** Every query is scoped to the signed-in operator, so other operators' requests do not exist for them. */
const list = (operatorId: string, query: OwnListQuery) => {
  const filter = { ...buildBaseFilter(query, ['requestNumber', 'customerName']), operatorId: new Types.ObjectId(operatorId) };
  return paginateRequests(filter, query);
};

const get = async (operatorId: string, id: string) => {
  const doc = await CollectionRequest.findOne({ _id: id, operatorId }).lean();
  if (!doc) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  return presentDetail(doc as unknown as RequestDoc);
};

const schedule = async (operator: Actor, id: string, input: ScheduleInput) => {
  const doc = await transitionRequest({
    filter: { _id: id, operatorId: operator.id },
    from: OPERATOR_SCHEDULABLE,
    set: { status: 'SCHEDULED', schedule: { date: input.date, timeSlot: input.timeSlot } },
    entries: [{ status: 'SCHEDULED', actor: operator, note: `Pickup confirmed for ${input.date}, ${input.timeSlot}` }],
  });

  await NotificationService.notifyUser(doc.customerId.toString(), {
    type: 'PICKUP_SCHEDULED',
    title: 'Pickup scheduled',
    message: `${doc.requestNumber} will be collected on ${input.date} (${input.timeSlot}).`,
    requestId: doc._id.toString(),
  });

  return presentDetail(doc);
};

/**
 * Records the actual weights and calculates the final fee on the backend:
 * Final Fee = Σ (actual weight × price saved on the request). The operator never sends a price or an amount.
 */
const collect = async (operator: Actor, id: string, input: CollectInput) => {
  const current = await CollectionRequest.findOne({ _id: id, operatorId: operator.id }).lean();
  if (!current) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);

  if (!OPERATOR_COLLECTABLE.includes(current.status)) {
    throw new AppError(409, 'Waste can only be recorded for a scheduled pickup', ERROR_CODES.INVALID_TRANSITION);
  }

  const expected = new Set(current.items.map((item) => item.categoryId.toString()));
  const provided = new Map(input.items.map((item) => [item.categoryId, item.actualWeightKg]));

  if (provided.size !== expected.size || [...expected].some((categoryId) => !provided.has(categoryId))) {
    throw new AppError(400, 'Record the actual weight for every selected category', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'items', message: 'Every category on the request needs an actual weight' },
    ]);
  }

  const items = current.items.map((item) => ({
    ...item,
    actualWeightKg: roundWeight(provided.get(item.categoryId.toString()) as number),
  }));

  const finalFee = calculateFee(items.map((item) => ({ pricePerKg: item.pricePerKg, weightKg: item.actualWeightKg })));

  // The status check inside the update makes a double submit a 409 instead of a double write.
  const doc = await transitionRequest({
    filter: { _id: id, operatorId: operator.id },
    from: OPERATOR_COLLECTABLE,
    set: {
      status: 'AWAITING_PAYMENT',
      items,
      finalFee,
      collectionDetails: { collectedAt: new Date(), notes: input.notes ?? null, proofImageUrl: input.proofImageUrl ?? null },
    },
    entries: [
      { status: 'COLLECTED', actor: operator, note: 'Waste collected and weighed' },
      { status: 'AWAITING_PAYMENT', actor: operator, note: `Final fee ৳${finalFee.toFixed(2)} is ready for payment` },
    ],
  });

  await NotificationService.notifyUser(doc.customerId.toString(), {
    type: 'WASTE_COLLECTED',
    title: 'Waste collected',
    message: `${doc.requestNumber} was collected. The final fee is ৳${finalFee.toFixed(2)}.`,
    requestId: doc._id.toString(),
  });

  return presentDetail(doc);
};

/**
 * Records how the collected waste was processed. Recycled and non-recycled weights
 * must add up to the actual collected weight; the request reaches COMPLETED here.
 */
const recycle = async (operator: Actor, id: string, input: RecycleRequestInput) => {
  const current = await CollectionRequest.findOne({ _id: id, operatorId: operator.id }).lean();
  if (!current) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  if (!OPERATOR_RECYCLABLE.includes(current.status)) {
    throw new AppError(409, 'Recycling can only be recorded for a paid request', ERROR_CODES.INVALID_TRANSITION);
  }

  const totalActualKg = roundWeight(current.items.reduce((sum, item) => sum + (item.actualWeightKg ?? 0), 0));
  const recycledWeightKg = roundWeight(input.recycledWeightKg);
  if (recycledWeightKg > totalActualKg) {
    throw new AppError(400, 'Recycled weight cannot exceed the collected weight', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'recycledWeightKg', message: `Enter a value between 0 and ${totalActualKg} kg` },
    ]);
  }

  const center = await RecyclingCenter.findOne({ _id: input.centerId, isActive: true }).lean();
  if (!center) {
    throw new AppError(400, 'Selected recycling center is not available', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'centerId', message: 'Select an active recycling center' },
    ]);
  }

  const nonRecycledWeightKg = roundWeight(totalActualKg - recycledWeightKg);

  const doc = await transitionRequest({
    filter: { _id: id, operatorId: operator.id },
    from: OPERATOR_RECYCLABLE,
    set: {
      status: 'COMPLETED',
      recyclingDetails: {
        processedAt: new Date(),
        recycledWeightKg,
        nonRecycledWeightKg,
        centerId: center._id,
        centerName: center.name,
        notes: input.notes ?? null,
      },
    },
    entries: [
      {
        status: 'COMPLETED',
        actor: operator,
        note: `Processed at ${center.name}: ${recycledWeightKg} kg recycled, ${nonRecycledWeightKg} kg non-recycled`,
      },
    ],
  });

  const payload = {
    type: 'RECYCLING_COMPLETED' as const,
    title: 'Recycling completed',
    message: `${doc.requestNumber} is complete: ${recycledWeightKg} kg recycled and ${nonRecycledWeightKg} kg non-recycled.`,
    requestId: doc._id.toString(),
  };
  await Promise.all([
    NotificationService.notifyUser(doc.customerId.toString(), payload),
    NotificationService.notifyAdmins(payload),
  ]);

  return presentDetail(doc);
};

export const OperatorRequestService = { list, get, schedule, collect, recycle };
