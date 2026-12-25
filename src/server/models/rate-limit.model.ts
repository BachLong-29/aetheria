import mongoose, { Schema } from 'mongoose';

export interface IRateLimit {
  _id: string;
  count: number;
  resetAt: Date;
}

const rateLimitSchema = new Schema<IRateLimit>({
  _id: { type: String, required: true },
  count: { type: Number, required: true },
  resetAt: { type: Date, required: true },
});

// Mongo drops a window once it has passed.
rateLimitSchema.index({ resetAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitModel =
  (mongoose.models.RateLimit as mongoose.Model<IRateLimit>) ??
  mongoose.model<IRateLimit>('RateLimit', rateLimitSchema);
