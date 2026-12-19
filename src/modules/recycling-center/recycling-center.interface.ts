import { Types } from 'mongoose';

export interface IRecyclingCenter {
  _id?: Types.ObjectId;
  name: string;
  address: string;
  city: string;
  isActive: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}
