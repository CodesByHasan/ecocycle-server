import mongoose, { Schema } from 'mongoose';
import { USER_ROLES } from '../../constants/roles';
import { PAYMENT_STATUSES, REQUEST_STATUSES, TIME_SLOTS } from './request.constants';
import { ICollectionRequest, IPaymentDetails, IRecyclingDetails, IRequestItem, IStatusHistory } from './request.interface';

const itemSchema = new Schema<IRequestItem>(
  {
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    categoryName: { type: String, required: true },
    pricePerKg: { type: Number, required: true, min: 0 },
    estimatedWeightKg: { type: Number, required: true, min: 0.1 },
    actualWeightKg: { type: Number, default: null, min: 0 },
    description: { type: String, default: null, trim: true, maxlength: 300 },
    imageUrl: { type: String, default: null },
  },
  { _id: false }
);

const historySchema = new Schema<IStatusHistory>(
  {
    status: { type: String, enum: REQUEST_STATUSES, required: true },
    at: { type: Date, required: true, default: Date.now },
    byUserId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    byRole: { type: String, enum: [...Object.values(USER_ROLES), 'SYSTEM'], required: true },
    note: { type: String, default: null, maxlength: 500 },
  },
  { _id: false }
);

const scheduleSchema = new Schema(
  {
    date: { type: String, required: true },
    timeSlot: { type: String, enum: TIME_SLOTS, required: true },
  },
  { _id: false }
);

const collectionDetailsSchema = new Schema(
  {
    collectedAt: { type: Date, required: true },
    notes: { type: String, default: null, maxlength: 500 },
    proofImageUrl: { type: String, default: null },
  },
  { _id: false }
);

const paymentDetailsSchema = new Schema<IPaymentDetails>(
  {
    paidAt: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const recyclingDetailsSchema = new Schema<IRecyclingDetails>(
  {
    processedAt: { type: Date, required: true },
    recycledWeightKg: { type: Number, required: true, min: 0 },
    nonRecycledWeightKg: { type: Number, required: true, min: 0 },
    centerId: { type: Schema.Types.ObjectId, ref: 'RecyclingCenter', default: null },
    centerName: { type: String, default: null },
    notes: { type: String, default: null, maxlength: 500 },
  },
  { _id: false }
);

const requestSchema = new Schema<ICollectionRequest>(
  {
    requestNumber: { type: String, required: true, unique: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, default: null },
    items: {
      type: [itemSchema],
      validate: [(value: unknown[]) => value.length > 0, 'At least one waste category is required'],
    },
    pickup: {
      address: { type: String, required: true, trim: true, maxlength: 250 },
      areaId: { type: Schema.Types.ObjectId, ref: 'Area', required: true },
      areaName: { type: String, required: true },
      city: { type: String, required: true },
      preferredDate: { type: String, required: true },
      preferredTimeSlot: { type: String, enum: TIME_SLOTS, required: true },
      instructions: { type: String, default: null, maxlength: 500 },
    },
    status: { type: String, enum: REQUEST_STATUSES, required: true, default: 'REQUESTED' },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true, default: 'UNPAID' },
    estimatedFee: { type: Number, required: true, min: 0 },
    finalFee: { type: Number, default: null, min: 0 },
    operatorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    schedule: { type: scheduleSchema, default: null },
    collectionDetails: { type: collectionDetailsSchema, default: null },
    paymentDetails: { type: paymentDetailsSchema, default: null },
    recyclingDetails: { type: recyclingDetailsSchema, default: null },
    rejectionReason: { type: String, default: null },
    statusHistory: { type: [historySchema], default: [] },
  },
  { collection: 'collection_requests', timestamps: true }
);

requestSchema.index({ customerId: 1, createdAt: -1 });
requestSchema.index({ operatorId: 1, status: 1, createdAt: -1 });
requestSchema.index({ status: 1, createdAt: -1 });
requestSchema.index({ paymentStatus: 1 });
requestSchema.index({ 'items.categoryId': 1 });
requestSchema.index({ 'pickup.areaId': 1 });

export const CollectionRequest = mongoose.model<ICollectionRequest>('CollectionRequest', requestSchema);
