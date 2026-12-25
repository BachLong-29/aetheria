import { z } from 'zod';

import { emailSchema, passwordSchema } from '@/libs/validations/common';
import { connectDB } from '@/libs/mongodb';
import { getRequestIp } from '@/server/libs/rate-limit';
import { RegistrationError } from '@/server/services/registration';
import { registration } from '@/server/services/registration-deps';
import { asyncHandler, errorResponse, successResponse, validateBody } from '@/server';

const bodySchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    locale: z.enum(['en', 'vi', 'th']).catch('en'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

// POST /api/v1/auth/register/start — mails a code. No account yet. The answer is the same
// whether or not the email is already registered.
export const POST = asyncHandler(async (req) => {
  const { data, error } = await validateBody(req, bodySchema);
  if (error) return error;

  await connectDB();
  try {
    return successResponse(await registration().start({ ...data, ip: getRequestIp(req) }));
  } catch (err) {
    if (err instanceof RegistrationError) return errorResponse(err.code, err.status);
    throw err;
  }
});
