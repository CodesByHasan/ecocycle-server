import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { USER_ROLES, USER_STATUSES } from '../../constants/roles';
import { AppError } from '../../utils/AppError';
import { NotificationService } from '../notification/notification.service';
import { User } from '../user/user.model';
import { ADMIN_CANCELLABLE, ADMIN_REASSIGNABLE, ADMIN_REJECTABLE } from './request.constants';
import { Actor, RequestDoc, buildBaseFilter, paginateRequests, presentDetail, transitionRequest } from './request.helpers';
import { CollectionRequest } from './request.model';
import { AdminListQuery, CancelRequestInput, RejectRequestInput } from './request.validation';

const list = (query: AdminListQuery) => {
  const filter = buildBaseFilter(query, ['requestNumber', 'customerName']);
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.operatorId) filter.operatorId = new Types.ObjectId(query.operatorId);
  if (query.areaId) filter['pickup.areaId'] = new Types.ObjectId(query.areaId);
  return paginateRequests(filter, query);
};

const get = async (id: string) => {
  const doc = await CollectionRequest.findById(id).lean();
  if (!doc) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  return presentDetail(doc as unknown as RequestDoc);
};

/** The operator must exist, be an OPERATOR and be active: an inactive operator is a 400. */
const requireActiveOperator = async (operatorId: string) => {
  const operator = await User.findOne({ _id: operatorId, role: USER_ROLES.OPERATOR }).lean();

  if (!operator) {
    throw new AppError(400, 'Selected operator does not exist', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'operatorId', message: 'Operator not found' },
    ]);
  }
  if (operator.status !== USER_STATUSES.ACTIVE) {
    throw new AppError(400, 'Selected operator is inactive', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'operatorId', message: 'Operator is inactive' },
    ]);
  }
  return operator;
};

const approve = async (id: string, operatorId: string, actor: Actor) => {
  const operator = await requireActiveOperator(operatorId);

  const doc = await transitionRequest({
    filter: { _id: id },
    from: ['REQUESTED'],
    set: { status: 'APPROVED', operatorId },
    entries: [{ status: 'APPROVED', actor, note: `Approved and assigned to ${operator.name}` }],
  });

  await Promise.all([
    NotificationService.notifyUser(doc.customerId.toString(), {
      type: 'REQUEST_APPROVED',
      title: 'Request approved',
      message: `${doc.requestNumber} was approved. ${operator.name} will handle your pickup.`,
      requestId: doc._id.toString(),
    }),
    NotificationService.notifyUser(operatorId, {
      type: 'REQUEST_ASSIGNED',
      title: 'New request assigned',
      message: `${doc.requestNumber} was assigned to you.`,
      requestId: doc._id.toString(),
    }),
  ]);

  return presentDetail(doc);
};

const reject = async (id: string, input: RejectRequestInput, actor: Actor) => {
  const doc = await transitionRequest({
    filter: { _id: id },
    from: ADMIN_REJECTABLE, // only before collection starts
    set: { status: 'REJECTED', rejectionReason: input.reason },
    entries: [{ status: 'REJECTED', actor, note: input.reason }],
  });

  await NotificationService.notifyUser(doc.customerId.toString(), {
    type: 'REQUEST_REJECTED',
    title: 'Request rejected',
    message: `${doc.requestNumber} was rejected: ${input.reason}`,
    requestId: doc._id.toString(),
  });

  return presentDetail(doc);
};

/** Reassigning resets the status to APPROVED so the new operator confirms their own schedule. */
const reassign = async (id: string, operatorId: string, actor: Actor) => {
  const operator = await requireActiveOperator(operatorId);

  const current = await CollectionRequest.findById(id).select('operatorId').lean();
  if (!current) throw new AppError(404, 'Collection request not found', ERROR_CODES.NOT_FOUND);
  if (current.operatorId?.toString() === operatorId) {
    throw new AppError(400, 'This operator is already assigned to the request', ERROR_CODES.VALIDATION_ERROR, [
      { field: 'operatorId', message: 'Already assigned' },
    ]);
  }

  const doc = await transitionRequest({
    filter: { _id: id },
    from: ADMIN_REASSIGNABLE,
    set: { status: 'APPROVED', operatorId, schedule: null },
    entries: [{ status: 'APPROVED', actor, note: `Reassigned to ${operator.name}; pickup needs to be rescheduled` }],
  });

  await Promise.all([
    NotificationService.notifyUser(operatorId, {
      type: 'REQUEST_ASSIGNED',
      title: 'New request assigned',
      message: `${doc.requestNumber} was assigned to you.`,
      requestId: doc._id.toString(),
    }),
    NotificationService.notifyUser(doc.customerId.toString(), {
      type: 'REQUEST_APPROVED',
      title: 'Operator changed',
      message: `${doc.requestNumber} was reassigned to ${operator.name}.`,
      requestId: doc._id.toString(),
    }),
  ]);

  return presentDetail(doc);
};

/** Admin cancels a request before collection starts (distinct from rejecting a new request). */
const cancel = async (id: string, input: CancelRequestInput, actor: Actor) => {
  const doc = await transitionRequest({
    filter: { _id: id },
    from: ADMIN_CANCELLABLE,
    set: { status: 'CANCELLED' },
    entries: [{ status: 'CANCELLED', actor, note: input.reason ?? 'Cancelled by admin' }],
  });

  await Promise.all([
    NotificationService.notifyUser(doc.customerId.toString(), {
      type: 'REQUEST_CANCELLED',
      title: 'Request cancelled',
      message: input.reason ? `${doc.requestNumber} was cancelled: ${input.reason}` : `${doc.requestNumber} was cancelled by EcoCycle.`,
      requestId: doc._id.toString(),
    }),
    doc.operatorId
      ? NotificationService.notifyUser(doc.operatorId.toString(), {
          type: 'REQUEST_CANCELLED',
          title: 'Request cancelled',
          message: `${doc.requestNumber} was cancelled by EcoCycle.`,
          requestId: doc._id.toString(),
        })
      : Promise.resolve(),
  ]);

  return presentDetail(doc);
};

export const AdminRequestService = { list, get, approve, reject, reassign, cancel };
