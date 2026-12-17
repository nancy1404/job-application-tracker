import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import bcrypt from 'bcryptjs';

const scryptCost = 16_384;
const scryptBlockSize = 8;
const scryptParallelization = 1;
const keyLength = 64;
export const MAX_PASSWORD_BYTES = 1024;

function deriveKey(password: string, salt: Buffer) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(
      password,
      salt,
      keyLength,
      {
        N: scryptCost,
        r: scryptBlockSize,
        p: scryptParallelization,
        maxmem: 32 * 1024 * 1024,
      },
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }

        resolve(derivedKey);
      }
    );
  });
}

export async function hashPassword(password: string) {
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    throw new Error('Password exceeds the maximum supported length.');
  }

  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);

  return `$scrypt$${scryptCost}$${scryptBlockSize}$${scryptParallelization}$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password: string, passwordHash: string) {
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return false;
  }

  const parts = passwordHash.split('$');

  if (parts[1] === 'scrypt') {
    if (
      parts.length !== 7 ||
      parts[2] !== String(scryptCost) ||
      parts[3] !== String(scryptBlockSize) ||
      parts[4] !== String(scryptParallelization) ||
      !/^[a-f0-9]{32}$/.test(parts[5]) ||
      !/^[a-f0-9]{128}$/.test(parts[6])
    ) {
      return false;
    }

    const salt = Buffer.from(parts[5], 'hex');
    const expectedKey = Buffer.from(parts[6], 'hex');
    const actualKey = await deriveKey(password, salt);

    return timingSafeEqual(actualKey, expectedKey);
  }

  if (passwordHash.startsWith('$2')) {
    return bcrypt.compare(password, passwordHash);
  }

  return false;
}
