import { Types } from 'mongoose';

export interface ICategory {
  _id?: Types.ObjectId;
  name: string;
  description: string;
  imageUrl: string;
  acceptedExamples: string[];
  pricePerKg: number;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
