import { Types } from 'mongoose';
import { ERROR_CODES } from '../../constants/errorCodes';
import { AppError } from '../../utils/AppError';
import { MongoFilter, buildPagination, parseSort, searchRegex, skipFor } from '../../utils/pagination';
import { Payment } from './payment.model';
import { ListPaymentsQuery } from './payment.validation';
import { PaymentDoc, toPaymentView } from './payment.view';

/** A customer only ever sees their own payments: the filter is built from the session user. */
const listMine = async (customerId: string, query: ListPaymentsQuery) => {
  const filter: MongoFilter = { customerId: new Types.ObjectId(customerId) };
  if (query.status) filter.status = query.status;
  if (query.search) {
    const pattern = searchRegex(query.search);
    filter.$or = [{ requestNumber: pattern }, { sessionId: pattern }, { paymentIntentId: pattern }];
  }

  const [payments, total] = await Promise.all([
    Payment.find(filter).sort(parseSort(query.sort)).skip(skipFor(query)).limit(query.limit).lean(),
    Payment.countDocuments(filter),
  ]);

  return { data: payments.map((payment) => toPaymentView(payment as PaymentDoc)), pagination: buildPagination(query, total) };
};

const getMine = async (customerId: string, id: string) => {
  const payment = await Payment.findOne({ _id: id, customerId }).lean();
  if (!payment) throw new AppError(404, 'Payment not found', ERROR_CODES.NOT_FOUND);
  return toPaymentView(payment as PaymentDoc);
};

export const PaymentQueryService = { listMine, getMine };
