import EmailOtp from '../models/EmailOtp.js'
import { sendOtpEmail } from './emailService.js'
import { normalizeEmail } from '../utils/emailValidation.js'
import {
  OTP_EXPIRY_MINUTES,
  OTP_EXPIRY_MS,
  OTP_MAX_ATTEMPTS,
  OTP_RESEND_COOLDOWN_MS,
  OTP_RESEND_COOLDOWN_SECONDS,
  generateNumericOtp,
  hashOtpCode,
  verifyOtpHash,
} from '../utils/otpUtils.js'

export async function issueAndSendOtp({ user, purpose }) {
  const normalizedEmail = normalizeEmail(user.email)
  const now = new Date()

  // Enforce resend cooldown against any currently active OTP for this user+purpose
  const existingActive = await EmailOtp.findOne({
    userId: user._id,
    purpose,
    consumedAt: null,
  }).sort({ lastSentAt: -1 })

  if (existingActive && existingActive.expiresAt > now) {
    const elapsedMs = now.getTime() - new Date(existingActive.lastSentAt).getTime()
    if (elapsedMs < OTP_RESEND_COOLDOWN_MS) {
      const retryAfterSeconds = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - elapsedMs) / 1000,
      )
      return {
        issued: false,
        sent: false,
        cooldownActive: true,
        retryAfterSeconds,
        message: `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
      }
    }
  }

  // Invalidate any prior active OTPs for this user and purpose
  await EmailOtp.updateMany(
    { userId: user._id, purpose, consumedAt: null },
    { $set: { consumedAt: now } },
  )

  const otpCode = generateNumericOtp()
  const otpHash = hashOtpCode(otpCode, {
    email: normalizedEmail,
    purpose,
  })
  const expiresAt = new Date(now.getTime() + OTP_EXPIRY_MS)

  const createdOtp = await EmailOtp.create({
    userId: user._id,
    email: normalizedEmail,
    otpHash,
    expiresAt,
    attempts: 0,
    maxAttempts: OTP_MAX_ATTEMPTS,
    lastSentAt: now,
    consumedAt: null,
    purpose,
  })

  const delivery = await sendOtpEmail({
    to: normalizedEmail,
    fullName: user.fullName,
    otpCode,
    purpose,
    expiryMinutes: OTP_EXPIRY_MINUTES,
  })

  if (!delivery.sent) {
    // Discard the unsent OTP so a failed delivery neither creates a false active code
    // nor locks the user out of retrying immediately once mail recovers.
    await EmailOtp.deleteOne({ _id: createdOtp._id })
    return {
      issued: false,
      sent: false,
      cooldownActive: false,
      retryAfterSeconds: 0,
      reason: delivery.reason,
      message: delivery.message,
    }
  }

  return {
    issued: true,
    sent: true,
    cooldownActive: false,
    retryAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
    expiresAt,
    message: delivery.message,
  }
}

export async function verifyOtpRecord({
  email,
  otp,
  purpose,
  consumeOnSuccess = true,
}) {
  const normalizedEmail = normalizeEmail(email)
  const normalizedOtp = typeof otp === 'string' ? otp.trim() : ''

  if (!/^\d{6}$/.test(normalizedOtp)) {
    return {
      ok: false,
      status: 400,
      code: 'INVALID_OTP_FORMAT',
      message: 'Please enter a valid 6-digit verification code.',
    }
  }

  const activeOtp = await EmailOtp.findOne({
    email: normalizedEmail,
    purpose,
    consumedAt: null,
  })
    .select('+otpHash')
    .sort({ createdAt: -1 })

  if (!activeOtp) {
    return {
      ok: false,
      status: 400,
      code: 'OTP_NOT_FOUND',
      message: 'Invalid or expired verification code. Request a new code to continue.',
    }
  }

  const now = new Date()

  // Application-level expiry check (never rely solely on MongoDB TTL cleanup)
  if (activeOtp.expiresAt <= now) {
    await EmailOtp.updateOne(
      { _id: activeOtp._id, consumedAt: null },
      { $set: { consumedAt: now } },
    )
    return {
      ok: false,
      status: 400,
      code: 'OTP_EXPIRED',
      message: 'This verification code has expired. Please request a new code.',
    }
  }

  if (activeOtp.attempts >= activeOtp.maxAttempts) {
    return {
      ok: false,
      status: 429,
      code: 'TOO_MANY_ATTEMPTS',
      message:
        'Too many incorrect verification attempts. Please request a new verification code.',
    }
  }

  const isMatch = verifyOtpHash(normalizedOtp, activeOtp.otpHash, {
    email: normalizedEmail,
    purpose,
  })

  if (!isMatch) {
    const updated = await EmailOtp.findOneAndUpdate(
      { _id: activeOtp._id, consumedAt: null },
      { $inc: { attempts: 1 } },
      { new: true },
    )

    const attemptsUsed = updated?.attempts ?? activeOtp.attempts + 1
    const maxAttempts = activeOtp.maxAttempts

    if (attemptsUsed >= maxAttempts) {
      await EmailOtp.updateOne(
        { _id: activeOtp._id, consumedAt: null },
        { $set: { consumedAt: now } },
      )
      return {
        ok: false,
        status: 429,
        code: 'TOO_MANY_ATTEMPTS',
        message:
          'Too many incorrect verification attempts. Please request a new verification code.',
      }
    }

    const remaining = Math.max(0, maxAttempts - attemptsUsed)
    return {
      ok: false,
      status: 400,
      code: 'INVALID_OTP',
      message: `Incorrect verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
    }
  }

  if (!consumeOnSuccess) {
    return {
      ok: true,
      status: 200,
      otpRecord: activeOtp,
    }
  }

  // Atomic consumption guarantees single-use even under concurrent submissions
  const consumed = await EmailOtp.findOneAndUpdate(
    { _id: activeOtp._id, consumedAt: null },
    { $set: { consumedAt: now } },
    { new: true },
  )

  if (!consumed) {
    return {
      ok: false,
      status: 400,
      code: 'OTP_ALREADY_USED',
      message: 'This verification code has already been used. Please request a new code.',
    }
  }

  return {
    ok: true,
    status: 200,
    otpRecord: consumed,
  }
}
