import { hash, verify } from '@node-rs/argon2';

const ARGON2_OPTIONS = {
  // Argon2id is the package default; be explicit about the recommended parameters.
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

export const hashPassword = (password: string): Promise<string> => hash(password, ARGON2_OPTIONS);

export const verifyPassword = async (passwordHash: string, password: string): Promise<boolean> => {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
};

let dummyHashPromise: Promise<string> | undefined;

/**
 * Used when an email does not exist or has no password, so login still spends
 * the same time hashing and does not reveal which accounts exist.
 */
export const getDummyPasswordHash = (): Promise<string> => {
  dummyHashPromise ??= hashPassword('dummy-password-used-only-for-timing');
  return dummyHashPromise;
};
