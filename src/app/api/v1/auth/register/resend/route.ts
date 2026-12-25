import { z } from 'zod';

import { connectDB } from '@/libs/mongodb';
import { getRequestIp } from '@/server/libs/rate-limit';
import { RegistrationError } from '@/server/services/registration';
import { registration } from '@/server/services/registration-deps';
import { asyncHandler, errorResponse, successResponse, validateBody } from '@/server';

const bodySchema = z.object({ registrationId: z.string().min(1) });

// POST /api/v1/auth/register/resend — a new code for the same sign-up.
export const POST = asyncHandler(async (req) => {
  const { data, error } = await validateBody(req, bodySchema);
  if (error) return error;

  await connectDB();
  try {
    return successResponse(await registration().resend(data.registrationId, getRequestIp(req)));
  } catch (err) {
    if (err instanceof RegistrationError) return errorResponse(err.code, err.status);
    throw err;
  }
});
