import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

import { validateServerEnv } from '@/configs/env';
import { isDuplicateKeyError } from '@/server/helpers/duplicate-key';
import {
  PendingRegistrationModel,
  type IPendingRegistration,
} from '@/server/models/pending-registration.model';
import { UserModel } from '@/server/models/user.model';

import { mailer } from './mailer';
import { hitLimit } from './rate-limit-db';
import { createRegistration, type PendingRecord, type RegistrationDeps } from './registration';

function toRecord(doc: IPendingRegistration): PendingRecord {
  return {
    id: doc._id.toString(),
    email: doc.email,
    name: doc.name,
    locale: doc.locale,
    passwordHash: doc.passwordHash,
    codeHash: doc.codeHash,
    codeExpiresAt: doc.codeExpiresAt.getTime(),
    lastSentAt: doc.lastSentAt.getTime(),
    attempts: doc.attempts,
  };
}

const pendings: RegistrationDeps['pendings'] = {
  newId: () => new mongoose.Types.ObjectId().toString(),
  create: async ({ id, codeExpiresAt, lastSentAt, ...rest }) => {
    await PendingRegistrationModel.create({
      ...rest,
      _id: id,
      codeExpiresAt: new Date(codeExpiresAt),
      lastSentAt: new Date(lastSentAt),
    });
  },
  find: async (id) => {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await PendingRegistrationModel.findById(id).lean();
    return doc ? toRecord(doc) : null;
  },
  claimAttempt: async (id, max) => {
    if (!mongoose.isValidObjectId(id)) return null;
    const doc = await PendingRegistrationModel.findOneAndUpdate(
      { _id: id, attempts: { $lt: max } },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    ).lean();
    return doc ? toRecord(doc) : null;
  },
  claimSend: async (id, sentBefore, { codeHash, codeExpiresAt, lastSentAt }) => {
    const written = await PendingRegistrationModel.updateOne(
      { _id: id, lastSentAt: { $lte: new Date(sentBefore) } },
      {
        $set: {
          attempts: 0,
          codeExpiresAt: new Date(codeExpiresAt),
          lastSentAt: new Date(lastSentAt),
          ...(codeHash ? { codeHash } : {}),
        },
      },
    );
    return written.modifiedCount > 0;
  },
  remove: async (id) => {
    await PendingRegistrationModel.deleteOne({ _id: id });
  },
};

const users: RegistrationDeps['users'] = {
  exists: async (email) => Boolean(await UserModel.exists({ email })),
  create: async (input) => {
    try {
      const user = await UserModel.create(input);
      return { id: user._id.toString(), email: user.email, name: user.name };
    } catch (err) {
      if (isDuplicateKeyError(err)) return null;
      throw err;
    }
  },
};

/** Sign-up wired to the database and mail. Call after `connectDB()`. */
export function registration() {
  return createRegistration({
    now: Date.now,
    secret: validateServerEnv().AUTH_SECRET,
    hashPassword: (password) => bcrypt.hash(password, 12),
    limit: hitLimit,
    mailer,
    users,
    pendings,
  });
}
