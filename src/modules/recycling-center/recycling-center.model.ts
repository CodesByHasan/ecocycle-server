import mongoose, { Schema } from 'mongoose';
import { IRecyclingCenter } from './recycling-center.interface';

const recyclingCenterSchema = new Schema<IRecyclingCenter>(
  {
    name: { type: String, required: true, unique: true, trim: true, minlength: 2, maxlength: 120 },
    address: { type: String, required: true, trim: true, maxlength: 250 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    isActive: { type: Boolean, required: true, default: true },
  },
  { collection: 'recycling_centers', timestamps: true }
);

recyclingCenterSchema.index({ isActive: 1, name: 1 });

export const RecyclingCenter = mongoose.model<IRecyclingCenter>('RecyclingCenter', recyclingCenterSchema);
