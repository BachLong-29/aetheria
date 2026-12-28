import bcrypt from 'bcryptjs';
import { z } from 'zod';

import { connectDB } from '@/libs/mongodb';
import { UserModel } from '@/server/models/user.model';
import { signedIn } from '@/server/helpers/auth-cookies';
import { getRequestIp } from '@/server/libs/rate-limit';
import { hitLimit } from '@/server/services/rate-limit-db';
import { issueSession } from '@/server/services/session';
import { asyncHandler, errorResponse, unauthorizedResponse } from '@/server';
import { validateBody } from '@/server/validate';

const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

const LOGIN_LIMIT = 10;
/** A cost-12 hash of nothing anyone types. */
const NO_ACCOUNT_HASH = bcrypt.hashSync('no-such-account', 12);
const LOGIN_WINDOW_MS = 15 * 60_000;

export const POST = asyncHandler(async (req) => {
  const { data, error } = await validateBody(req, loginSchema);
  if (error) return error;

  await connectDB();

  const email = data.email.toLowerCase();
  // Every try counts, right or wrong: that is what slows password guessing down.
  const key = `login:${getRequestIp(req)}:${email}`;
  if (!(await hitLimit(key, LOGIN_LIMIT, LOGIN_WINDOW_MS))) {
    return errorResponse('too_many_requests', 429);
  }

  const user = await UserModel.findOne({ email });
  // Compared even with no account, so the response time does not tell which emails exist.
  const isValid = await bcrypt.compare(data.password, user?.password ?? NO_ACCOUNT_HASH);
  if (!user?.password || !isValid) return unauthorizedResponse('Invalid credentials');

  return signedIn(req, issueSession(user), 'Login successful');
});
