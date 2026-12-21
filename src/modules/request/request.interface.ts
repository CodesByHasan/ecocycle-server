import { Types } from 'mongoose';
import { UserRole } from '../../constants/roles';
import { PaymentStatus, RequestStatus, TimeSlot } from './request.constants';

export interface IRequestItem {
  categoryId: Types.ObjectId;
  categoryName: string;
  pricePerKg: number; // snapshot at request time
  estimatedWeightKg: number;
  actualWeightKg: number | null;
  description: string | null;
  imageUrl: string | null;
}

export interface IStatusHistory {
  status: RequestStatus;
  at: Date;
  byUserId: Types.ObjectId | null;
  byRole: UserRole | 'SYSTEM';
  note: string | null;
}

export interface IPaymentDetails {
  paidAt: Date;
  amount: number;
}

export interface IRecyclingDetails {
  processedAt: Date;
  recycledWeightKg: number;
  nonRecycledWeightKg: number;
  centerId: Types.ObjectId | null;
  centerName: string | null;
  notes: string | null;
}

export interface ICollectionRequest {
  _id?: Types.ObjectId;
  requestNumber: string;
  customerId: Types.ObjectId;
  customerName: string;
  customerPhone: string | null;
  items: IRequestItem[];
  pickup: {
    address: string;
    areaId: Types.ObjectId;
    areaName: string;
    city: string;
    preferredDate: string; // YYYY-MM-DD (Asia/Dhaka)
    preferredTimeSlot: TimeSlot;
    instructions: string | null;
  };
  status: RequestStatus;
  paymentStatus: PaymentStatus;
  estimatedFee: number;
  finalFee: number | null;
  operatorId: Types.ObjectId | null;
  schedule: { date: string; timeSlot: TimeSlot } | null;
  collectionDetails: { collectedAt: Date; notes: string | null; proofImageUrl: string | null } | null;
  paymentDetails: IPaymentDetails | null;
  recyclingDetails: IRecyclingDetails | null;
  rejectionReason: string | null;
  statusHistory: IStatusHistory[];
  createdAt?: Date;
  updatedAt?: Date;
}
