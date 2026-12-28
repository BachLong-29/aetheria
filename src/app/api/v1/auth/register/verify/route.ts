import { z } from 'zod';

import { connectDB } from '@/libs/mongodb';
import { signedIn } from '@/server/helpers/auth-cookies';
import { UserModel } from '@/server/models/user.model';
import { RegistrationError } from '@/server/services/registration';
import { registration } from '@/server/services/registration-deps';
import { issueSession } from '@/server/services/session';
import { asyncHandler, errorResponse, validateBody } from '@/server';

const bodySchema = z.object({
  registrationId: z.string().min(1),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

// POST /api/v1/auth/register/verify — the right code creates the account and signs in.
export const POST = asyncHandler(async (req) => {
  const { data, error } = await validateBody(req, bodySchema);
  if (error) return error;

  await connectDB();
  try {
    const created = await registration().verify(data.registrationId, data.code);
    const user = await UserModel.findById(created.id).orFail();
    return signedIn(req, issueSession(user), 'Account created successfully', 201);
  } catch (err) {
    if (err instanceof RegistrationError) return errorResponse(err.code, err.status);
    throw err;
  }
});
