import { Types } from 'mongoose';

export interface IArea {
  _id?: Types.ObjectId;
  name: string;
  city: string;
  description: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
