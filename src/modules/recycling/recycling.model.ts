import mongoose, { Schema, Types } from 'mongoose';

export const PROCESSING_STATUSES = ['PENDING', 'PROCESSED'] as const;
export type ProcessingStatus = (typeof PROCESSING_STATUSES)[number];

export interface IRecyclingRecord {
  _id?: Types.ObjectId;
  requestId: Types.ObjectId;
  requestNumber: string;
  operatorId: Types.ObjectId | null;
  categoryId: Types.ObjectId;
  categoryName: string;
  actualWeightKg: number;
  recyclableKg: number | null;
  nonRecyclableKg: number | null;
  centerId: Types.ObjectId | null;
  centerName: string | null;
  notes: string | null;
  status: ProcessingStatus;
  processedAt: Date | null;
  areaName: string;
  city: string;
}

const recyclingSchema = new Schema<IRecyclingRecord>(
  {
    requestId: { type: Schema.Types.ObjectId, ref: 'CollectionRequest', required: true },
    requestNumber: { type: String, required: true },
    operatorId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    categoryName: { type: String, required: true },
    actualWeightKg: { type: Number, required: true, min: 0 },
    recyclableKg: { type: Number, default: null, min: 0 },
    nonRecyclableKg: { type: Number, default: null, min: 0 },
    centerId: { type: Schema.Types.ObjectId, ref: 'RecyclingCenter', default: null },
    centerName: { type: String, default: null },
    notes: { type: String, default: null, maxlength: 500 },
    status: { type: String, enum: PROCESSING_STATUSES, required: true, default: 'PENDING' },
    processedAt: { type: Date, default: null },
    areaName: { type: String, required: true },
    city: { type: String, required: true },
  },
  { collection: 'recycling_records', timestamps: true }
);

recyclingSchema.index({ requestId: 1, categoryId: 1 }, { unique: true });
recyclingSchema.index({ operatorId: 1, status: 1 });
recyclingSchema.index({ centerId: 1, status: 1 });
recyclingSchema.index({ status: 1, processedAt: -1 });

export const RecyclingRecord = mongoose.model<IRecyclingRecord>('RecyclingRecord', recyclingSchema);
