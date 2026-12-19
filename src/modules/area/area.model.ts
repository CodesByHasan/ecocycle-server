import mongoose, { Schema } from 'mongoose';
import { IArea } from './area.interface';

const areaSchema = new Schema<IArea>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    city: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    description: { type: String, required: true, trim: true, maxlength: 300 },
    isActive: { type: Boolean, required: true, default: true },
  },
  { collection: 'areas', timestamps: true }
);

areaSchema.index({ name: 1, city: 1 }, { unique: true });
areaSchema.index({ isActive: 1, city: 1 });

export const Area = mongoose.model<IArea>('Area', areaSchema);
