import { signAccessToken, signRefreshToken } from '@/libs/jwt';
import type { IUser } from '@/server/models/user.model';

/** What a client gets on signing in: who they are and a fresh token pair. */
export function issueSession(user: IUser) {
  const id = user._id.toString();
  return {
    user: {
      id,
      email: user.email,
      name: user.name,
      role: user.role,
      avatar: user.avatar,
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
    },
    tokens: {
      accessToken: signAccessToken({ sub: id, email: user.email, role: user.role }),
      refreshToken: signRefreshToken({ sub: id }),
    },
  };
}
