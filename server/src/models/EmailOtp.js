import mongoose from 'mongoose'
import { normalizeEmail } from '../utils/emailValidation.js'

export const OTP_PURPOSES = ['email_verification', 'password_reset']

const emailOtpSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
    },
    email: {
      type: String,
      required: [true, 'Normalized email is required.'],
      trim: true,
      lowercase: true,
      set: normalizeEmail,
    },
    otpHash: {
      type: String,
      required: [true, 'OTP hash is required.'],
      select: false,
    },
    expiresAt: {
      type: Date,
      required: [true, 'OTP expiration date is required.'],
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    maxAttempts: {
      type: Number,
      default: 5,
      min: 1,
    },
    lastSentAt: {
      type: Date,
      required: [true, 'Last sent timestamp is required.'],
      default: Date.now,
    },
    consumedAt: {
      type: Date,
      default: null,
    },
    purpose: {
      type: String,
      enum: {
        values: OTP_PURPOSES,
        message: 'OTP purpose must be email_verification or password_reset.',
      },
      required: [true, 'OTP purpose is required.'],
    },
  },
  {
    collection: 'email_otps',
    timestamps: true,
    autoIndex: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret.otpHash
        return ret
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.otpHash
        return ret
      },
    },
  },
)

emailOtpSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'email_otps_ttl' },
)
emailOtpSchema.index(
  { userId: 1, purpose: 1, consumedAt: 1 },
  { name: 'email_otps_user_purpose_consumed' },
)
emailOtpSchema.index(
  { email: 1, purpose: 1, consumedAt: 1 },
  { name: 'email_otps_email_purpose_consumed' },
)

const EmailOtp =
  mongoose.models.EmailOtp || mongoose.model('EmailOtp', emailOtpSchema)

export default EmailOtp
