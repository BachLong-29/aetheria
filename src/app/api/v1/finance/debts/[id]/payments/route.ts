import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { PAID_EXPR, paymentSchema, serializeDebt } from '@/server/helpers/debt';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { DebtModel } from '@/server/models/debt.model';
import {
  asyncHandler,
  createdResponse,
  errorResponse,
  notFoundResponse,
  unauthorizedResponse,
} from '@/server';
import { validateBody } from '@/server/validate';

// POST /api/v1/finance/debts/:id/payments
export const POST = asyncHandler(async (req: NextRequest, ctx) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { id } = await ctx.params;
  const { data, error } = await validateBody(req, paymentSchema);
  if (error) return error;

  await connectDB();

  const owned = { _id: id, userId: user.sub };
  // One conditional update, so two payments sent at once cannot both fit into what is left.
  const debt = await DebtModel.findOneAndUpdate(
    { ...owned, $expr: { $lte: [{ $add: [PAID_EXPR, data.amount] }, '$amount'] } },
    { $push: { payments: data } },
    { new: true },
  );
  if (!debt) {
    return (await DebtModel.exists(owned))
      ? errorResponse('The payment is more than what is left', 400)
      : notFoundResponse('Debt not found');
  }

  return createdResponse(serializeDebt(debt), 'Payment recorded');
});
