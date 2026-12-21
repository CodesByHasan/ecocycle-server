import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import type { AuthenticatedUser } from '../../types/express';
import { AppError } from '../../utils/AppError';
import { Area } from '../area/area.model';
import { Category } from '../category/category.model';
import { NotificationService } from '../notification/notification.service';
import { CUSTOMER_CANCELLABLE, CUSTOMER_PAYABLE } from './request.constants';
import { calculateFee, roundWeight } from './request.fee';
import {
  RequestDoc,
  buildBaseFilter,
  generateRequestNumber,
  historyEntry,
  isDuplicateRequestNumber,
  paginateRequests,
  presentDetail,
  transitionRequest,
} from './request.helpers';
import { CollectionRequest } from './request.model';
import { CancelRequestInput, CreateRequestInput, OwnListQuery } from './request.validation';

const invalid = (field: string, message: string) =>
  new AppError(400, message, ERROR_CODES.VALIDATION_ERROR, [{ field, message }]);

/**
 * Everything that matters is recomputed here: category names, price snapshots, area and fee
 * come from the database, never from the browser.
 */
const create = async (customer: AuthenticatedUser, input: CreateRequestInput) => {
  const categoryIds = input.items.map((item) => item.categoryId);

  const [categories, area] = await Promise.all([
    Category.find({ _id: { $in: categoryIds }, isActive: true }).lean(),
    Area.findOne({ _id: input.pickup.areaId, isActive: true }).lean(),
  ]);

  if (categories.length !== categoryIds.length) throw invalid('items', 'One or more selected categories are unavailable');
  if (!area) throw invalid('pickup.areaId', 'Selected area is not an active service area');

  const byId = new Map(categories.map((category) => [category._id.toString(), category]));

  const items = input.items.map((item) => {
    const category = byId.get(item.categoryId)!;
    return {
      categoryId: category._id,
      categoryName: category.name,
      pricePerKg: category.pricePerKg, // price snapshot: later price edits never change this request
      estimatedWeightKg: roundWeight(item.estimatedWeightKg),
      actualWeightKg: null,
      description: item.description ?? null,
      imageUrl: item.imageUrl ?? null,
    };
  });

  const estimatedFee = calculateFee(items.map((item) => ({ pricePerKg: item.pricePerKg, weightKg: item.estimatedWeightKg })));

  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      const created = await CollectionRequest.create({
        requestNumber: generateRequestNumber(),
        customerId: new Types.ObjectId(customer.id),
        customerName: customer.name,
        customerPhone: customer.phone,
        items,
        pickup: {
          address: input.pickup.address,
          areaId: area._id,
          areaName: area.name,
          city: area.city,
          preferredDate: input.pickup.preferredDate,
          preferredTimeSlot: input.pickup.preferredTimeSlot,
          instructions: input.pickup.instructions ?? null,
        },
        status: 'REQUESTED',
        paymentStatus: 'UNPAID',
        estimatedFee,
        statusHistory: [historyEntry({ status: 'REQUESTED', actor: { id: customer.id, role: customer.role }, note: 'Request submitted' })],
      });

      const doc = created.toObject() as unknown as RequestDoc;
      await NotificationService.notifyAdmins({
        type: 'REQUEST_CREATED',
        title: 'New collection request',
        message: `${doc.requestNumber} was submitted by ${customer.name}.`,
        requestId: doc._id.toString(),
      });

      return presentDetail(doc);
    } catch (error) {
      if (isDuplicateRequestNumber(error)) continue;
      throw error;
    }
  }

  throw new AppError(503, 'Could not generate a request number. Please try again.', ERROR_CODES.SERVICE_UNAVAILABLE);
};

const listMine = (customerId: string, query: OwnListQuery) => {
  const filter = { ...buildBaseFilter(query, ['requestNumber']), customerId: new Types.ObjectId(customerId) };
  return paginateRequests(filter, query);
};

/** Another customer's request id behaves exactly like a missing one: 404. */
const getMine = async (customerId: string, id: string) => {
  const doc = await CollectionRequest.findOne({ _id: id, customerId }).lean();
  if (!doc) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  return presentDetail(doc as unknown as RequestDoc);
};

const cancel = async (customer: AuthenticatedUser, id: string, input: CancelRequestInput) => {
  const doc = await transitionRequest({
    filter: { _id: id, customerId: customer.id },
    from: CUSTOMER_CANCELLABLE, // after collection starts this returns 409
    set: { status: 'CANCELLED' },
    entries: [{ status: 'CANCELLED', actor: { id: customer.id, role: customer.role }, note: input.reason ?? 'Cancelled by customer' }],
  });

  const payload = {
    type: 'REQUEST_CANCELLED' as const,
    title: 'Request cancelled',
    message: `${doc.requestNumber} was cancelled by the customer.`,
    requestId: doc._id.toString(),
  };
  await Promise.all([
    NotificationService.notifyAdmins(payload),
    doc.operatorId ? NotificationService.notifyUser(doc.operatorId.toString(), payload) : Promise.resolve(),
  ]);

  return presentDetail(doc);
};

/**
 * Records the customer's final-fee payment. The amount is always taken from the
 * request's stored final fee, never from the browser.
 */
const pay = async (customer: AuthenticatedUser, id: string) => {
  const current = await CollectionRequest.findOne({ _id: id, customerId: customer.id }).lean();
  if (!current) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  if (!CUSTOMER_PAYABLE.includes(current.status) || current.finalFee === null) {
    throw new AppError(409, 'This request is not awaiting payment', ERROR_CODES.INVALID_TRANSITION);
  }

  const amount = current.finalFee;
  const doc = await transitionRequest({
    filter: { _id: id, customerId: customer.id },
    from: CUSTOMER_PAYABLE,
    set: {
      status: 'PAID',
      paymentStatus: 'PAID',
      paymentDetails: { paidAt: new Date(), amount },
    },
    entries: [
      {
        status: 'PAID',
        actor: { id: customer.id, role: customer.role },
        note: `Final fee ৳${amount.toFixed(2)} paid`,
      },
    ],
  });

  const payload = {
    type: 'PAYMENT_COMPLETED' as const,
    title: 'Payment received',
    message: `${doc.requestNumber} final fee ৳${amount.toFixed(2)} was paid.`,
    requestId: doc._id.toString(),
  };
  await Promise.all([
    NotificationService.notifyAdmins(payload),
    doc.operatorId ? NotificationService.notifyUser(doc.operatorId.toString(), payload) : Promise.resolve(),
  ]);

  return presentDetail(doc);
};

export const CustomerRequestService = { create, listMine, getMine, cancel, pay };
