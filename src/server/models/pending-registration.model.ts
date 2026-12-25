import mongoose, { Schema } from 'mongoose';

export interface IPendingRegistration {
  _id: mongoose.Types.ObjectId;
  email: string;
  name: string;
  locale: 'en' | 'vi' | 'th';
  passwordHash?: string;
  codeHash?: string;
  codeExpiresAt: Date;
  lastSentAt: Date;
  attempts: number;
  createdAt: Date;
}

const pendingSchema = new Schema<IPendingRegistration>(
  {
    email: { type: String, required: true },
    name: { type: String, required: true, maxlength: 100 },
    locale: { type: String, enum: ['en', 'vi', 'th'], required: true },
    passwordHash: { type: String },
    codeHash: { type: String },
    codeExpiresAt: { type: Date, required: true },
    lastSentAt: { type: Date, required: true },
    attempts: { type: Number, required: true, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Outlives its latest code, so that one can be sent again, then goes away by itself.
pendingSchema.index({ codeExpiresAt: 1 }, { expireAfterSeconds: 50 * 60 });

export const PendingRegistrationModel =
  (mongoose.models.PendingRegistration as mongoose.Model<IPendingRegistration>) ??
  mongoose.model<IPendingRegistration>('PendingRegistration', pendingSchema);
