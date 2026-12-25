import { RateLimitModel } from '@/server/models/rate-limit.model';
import { isDuplicateKeyError } from '@/server/helpers/duplicate-key';

/**
 * Fixed-window limit kept in MongoDB, so it holds across serverless instances (the in-memory
 * `libs/rate-limit.ts` does not). Counts one hit; false once `max` are used in the window.
 */
export async function hitLimit(key: string, max: number, windowMs: number): Promise<boolean> {
  const now = new Date();
  const open = { $gt: ['$resetAt', now] };
  const hit = () =>
    RateLimitModel.findOneAndUpdate(
      { _id: key },
      [
        {
          $set: {
            count: { $cond: [open, { $add: ['$count', 1] }, 1] },
            resetAt: { $cond: [open, '$resetAt', new Date(now.getTime() + windowMs)] },
          },
        },
      ],
      { upsert: true, returnDocument: 'after', updatePipeline: true },
    ).lean();

  // Two first hits at once both try to insert; the loser only has to try again.
  const window = await hit().catch((err) => {
    if (isDuplicateKeyError(err)) return hit();
    throw err;
  });
  return (window?.count ?? 1) <= max;
}
