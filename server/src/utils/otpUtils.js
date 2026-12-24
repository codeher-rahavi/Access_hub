import crypto from 'node:crypto'

export const OTP_LENGTH = 6
export const OTP_EXPIRY_MINUTES = 5
export const OTP_EXPIRY_MS = OTP_EXPIRY_MINUTES * 60 * 1000
export const OTP_RESEND_COOLDOWN_SECONDS = 60
export const OTP_RESEND_COOLDOWN_MS = OTP_RESEND_COOLDOWN_SECONDS * 1000
export const OTP_MAX_ATTEMPTS = 5

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString('hex')

function getOtpHmacKey() {
  const configured = process.env.OTP_HASH_SECRET || process.env.JWT_ACCESS_SECRET
  if (configured && configured.length >= 16) {
    return configured
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'OTP_HASH_SECRET (or JWT_ACCESS_SECRET) must be configured in production.',
    )
  }
  return EPHEMERAL_FALLBACK_KEY
}

export function generateNumericOtp() {
  const value = crypto.randomInt(0, 1_000_000)
  return String(value).padStart(OTP_LENGTH, '0')
}

export function hashOtpCode(otpCode, { email, purpose }) {
  const normalizedOtp = typeof otpCode === 'string' ? otpCode.trim() : ''
  const salt = crypto.randomBytes(16).toString('hex')
  const hmac = crypto
    .createHmac('sha256', getOtpHmacKey())
    .update(`${salt}:${purpose}:${String(email).trim().toLowerCase()}:${normalizedOtp}`)
    .digest('hex')
  return `${salt}:${hmac}`
}

export function verifyOtpHash(otpCode, storedOtpHash, { email, purpose }) {
  if (
    typeof otpCode !== 'string' ||
    typeof storedOtpHash !== 'string' ||
    !storedOtpHash.includes(':')
  ) {
    return false
  }

  const normalizedOtp = otpCode.trim()
  if (!/^\d{6}$/.test(normalizedOtp)) {
    return false
  }

  const [salt, expectedHex] = storedOtpHash.split(':')
  if (!salt || !expectedHex) {
    return false
  }

  const candidateHex = crypto
    .createHmac('sha256', getOtpHmacKey())
    .update(`${salt}:${purpose}:${String(email).trim().toLowerCase()}:${normalizedOtp}`)
    .digest('hex')

  const expectedBuf = Buffer.from(expectedHex, 'hex')
  const candidateBuf = Buffer.from(candidateHex, 'hex')

  if (expectedBuf.length !== candidateBuf.length) {
    return false
  }

  return crypto.timingSafeEqual(expectedBuf, candidateBuf)
}
