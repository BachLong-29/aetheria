import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { PAID_EXPR, serializeDebt, updateDebtSchema } from '@/server/helpers/debt';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { DebtModel } from '@/server/models/debt.model';
import {
  asyncHandler,
  errorResponse,
  notFoundResponse,
  successResponse,
  unauthorizedResponse,
} from '@/server';
import { validateBody } from '@/server/validate';

// PATCH /api/v1/finance/debts/:id
export const PATCH = asyncHandler(async (req: NextRequest, ctx) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { id } = await ctx.params;
  const { data, error } = await validateBody(req, updateDebtSchema);
  if (error) return error;

  await connectDB();

  const set: Record<string, unknown> = {};
  const unset: Record<string, 1> = {};
  for (const [key, value] of Object.entries(data)) {
    if (value === null || value === '') unset[key] = 1;
    else if (value !== undefined) set[key] = value;
  }

  const owned = { _id: id, userId: user.sub };
  const debt = await DebtModel.findOneAndUpdate(
    // The total may not drop under what has already been paid.
    { ...owned, ...(data.amount ? { $expr: { $lte: [PAID_EXPR, data.amount] } } : {}) },
    { $set: set, $unset: unset },
    { new: true, runValidators: true },
  );
  if (!debt) {
    return (await DebtModel.exists(owned))
      ? errorResponse('The amount is less than what has already been paid', 400)
      : notFoundResponse('Debt not found');
  }

  return successResponse(serializeDebt(debt), 'Debt updated');
});

// DELETE /api/v1/finance/debts/:id
export const DELETE = asyncHandler(async (req: NextRequest, ctx) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { id } = await ctx.params;
  await connectDB();

  const debt = await DebtModel.findOneAndDelete({ _id: id, userId: user.sub });
  if (!debt) return notFoundResponse('Debt not found');

  return successResponse(null, 'Debt deleted');
});
