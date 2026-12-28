import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { serializeDebt } from '@/server/helpers/debt';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { DebtModel } from '@/server/models/debt.model';
import { asyncHandler, notFoundResponse, successResponse, unauthorizedResponse } from '@/server';

// DELETE /api/v1/finance/debts/:id/payments/:paymentId — a payment recorded by mistake
export const DELETE = asyncHandler(async (req: NextRequest, ctx) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { id, paymentId } = await ctx.params;
  await connectDB();

  const debt = await DebtModel.findOneAndUpdate(
    { _id: id, userId: user.sub, 'payments._id': paymentId },
    { $pull: { payments: { _id: paymentId } } },
    { new: true },
  );
  if (!debt) return notFoundResponse('Payment not found');

  return successResponse(serializeDebt(debt), 'Payment removed');
});
