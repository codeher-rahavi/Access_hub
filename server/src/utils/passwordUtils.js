import bcrypt from 'bcryptjs'

export const BCRYPT_SALT_ROUNDS = 12

export async function hashPassword(plainPassword) {
  if (typeof plainPassword !== 'string' || plainPassword.length === 0) {
    throw new Error('Password must be a non-empty string.')
  }
  return bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS)
}

export async function verifyPassword(plainPassword, passwordHash) {
  if (typeof plainPassword !== 'string' || typeof passwordHash !== 'string') {
    return false
  }
  return bcrypt.compare(plainPassword, passwordHash)
}
