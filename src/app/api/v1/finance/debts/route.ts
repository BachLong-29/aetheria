import type { NextRequest } from 'next/server';

import { connectDB } from '@/libs/mongodb';
import { createDebtSchema, serializeDebt } from '@/server/helpers/debt';
import { getAuthUser } from '@/server/helpers/get-auth-user';
import { DebtModel } from '@/server/models/debt.model';
import { asyncHandler, createdResponse, successResponse, unauthorizedResponse } from '@/server';
import { validateBody } from '@/server/validate';

// GET /api/v1/finance/debts
export const GET = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  await connectDB();

  const debts = await DebtModel.find({ userId: user.sub }).sort({ date: -1, createdAt: -1 });

  return successResponse(debts.map(serializeDebt));
});

// POST /api/v1/finance/debts
export const POST = asyncHandler(async (req: NextRequest) => {
  const user = getAuthUser(req);
  if (!user) return unauthorizedResponse();

  const { data, error } = await validateBody(req, createDebtSchema);
  if (error) return error;

  await connectDB();

  const debt = await DebtModel.create({ ...data, userId: user.sub });

  return createdResponse(serializeDebt(debt), 'Debt created');
});
