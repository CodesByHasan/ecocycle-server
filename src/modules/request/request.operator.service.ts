import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { NotificationService } from '../notification/notification.service';
import { OPERATOR_COLLECTABLE, OPERATOR_SCHEDULABLE } from './request.constants';
import { calculateFee, roundWeight } from './request.fee';
import { Actor, RequestDoc, buildBaseFilter, paginateRequests, presentDetail, transitionRequest } from './request.helpers';
import { CollectionRequest } from './request.model';
import { CollectInput, OwnListQuery, ScheduleInput } from './request.validation';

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
      status: 'COLLECTED',
      items,
      finalFee,
      collectionDetails: { collectedAt: new Date(), notes: input.notes ?? null, proofImageUrl: input.proofImageUrl ?? null },
    },
    entries: [{ status: 'COLLECTED', actor: operator, note: `Waste collected and weighed. Final fee ৳${finalFee.toFixed(2)}` }],
  });

  await NotificationService.notifyUser(doc.customerId.toString(), {
    type: 'WASTE_COLLECTED',
    title: 'Waste collected',
    message: `${doc.requestNumber} was collected. The final fee is ৳${finalFee.toFixed(2)}.`,
    requestId: doc._id.toString(),
  });

  return presentDetail(doc);
};

/** Operator confirms the calculated final amount: COLLECTED -> AWAITING_PAYMENT. */
const confirmFinalFee = async (operator: Actor, id: string) => {
  const doc = await transitionRequest({
    filter: { _id: id, operatorId: operator.id },
    from: ['COLLECTED'],
    set: { status: 'AWAITING_PAYMENT' },
    entries: [{ status: 'AWAITING_PAYMENT', actor: operator, note: 'Final fee confirmed and ready for payment' }],
  });

  await NotificationService.notifyUser(doc.customerId.toString(), {
    type: 'PAYMENT_READY',
    title: 'Payment ready',
    message: `${doc.requestNumber} is ready for payment. The final fee is ৳${(doc.finalFee ?? 0).toFixed(2)}.`,
    requestId: doc._id.toString(),
  });

  return presentDetail(doc);
};

export const OperatorRequestService = { list, get, schedule, collect, confirmFinalFee };
