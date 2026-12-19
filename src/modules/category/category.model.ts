import mongoose, { Schema } from 'mongoose';
import { ICategory } from './category.interface';

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, unique: true, trim: true, minlength: 2, maxlength: 60 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 500 },
    imageUrl: { type: String, required: true, trim: true },
    acceptedExamples: { type: [String], default: [] },
    pricePerKg: { type: Number, required: true, min: 0 },
    isActive: { type: Boolean, required: true, default: true },
  },
  { collection: 'categories', timestamps: true }
);

categorySchema.index({ isActive: 1, name: 1 });

export const Category = mongoose.model<ICategory>('Category', categorySchema);
