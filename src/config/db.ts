import mongoose from 'mongoose';
import env from './env';

export type DatabaseStatus = 'CONNECTED' | 'CONNECTING' | 'DISCONNECTING' | 'DISCONNECTED';

const READY_STATE_MAP: Record<number, DatabaseStatus> = {
  0: 'DISCONNECTED',
  1: 'CONNECTED',
  2: 'CONNECTING',
  3: 'DISCONNECTING',
};

let listenersRegistered = false;

const registerConnectionListeners = (): void => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('error', (error: unknown) => {
    console.error('MongoDB connection error:', error instanceof Error ? error.message : error);
  });
  mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
};

export const connectDB = async (): Promise<void> => {
  registerConnectionListeners();
  try {
    await mongoose.connect(env.DATABASE_URL, { serverSelectionTimeoutMS: 5000 });
    console.log(`MongoDB connected (db: ${mongoose.connection.name || 'default'})`);
  } catch (error) {
    console.error('MongoDB connection failed:', error instanceof Error ? error.message : error);
    throw error;
  }
};

export const disconnectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

export const getDatabaseStatus = (): { status: DatabaseStatus; isConnected: boolean } => {
  const status = READY_STATE_MAP[mongoose.connection.readyState] ?? 'DISCONNECTED';
  return { status, isConnected: status === 'CONNECTED' };
};

export default connectDB;
