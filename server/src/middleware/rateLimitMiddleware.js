import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { normalizeEmail } from '../utils/emailValidation.js'

function buildIpKey(req) {
  return ipKeyGenerator(req.ip || req.socket?.remoteAddress || '127.0.0.1')
}

function buildAccountAndIpKey(req) {
  const normalizedIp = buildIpKey(req)
  const email = normalizeEmail(req.body?.email)
  return email ? `${normalizedIp}:${email}` : normalizedIp
}

function createJsonRateLimitHandler(message) {
  return (_req, res) => {
    res.status(429).json({
      success: false,
      code: 'RATE_LIMIT_EXCEEDED',
      message,
    })
  }
}

export const registerRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildIpKey,
  handler: createJsonRateLimitHandler(
    'Too many registration requests from this network. Please wait before trying again.',
  ),
})

export const otpRequestRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildAccountAndIpKey,
  handler: createJsonRateLimitHandler(
    'Too many verification code requests. Please wait a few minutes before requesting another code.',
  ),
})

export const otpVerifyRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildAccountAndIpKey,
  handler: createJsonRateLimitHandler(
    'Too many verification attempts. Please wait before trying again.',
  ),
})

export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: buildAccountAndIpKey,
  handler: createJsonRateLimitHandler(
    'Too many sign-in attempts. Please wait a few minutes before trying again.',
  ),
})

export const resourceCreateRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user?._id ? `${buildIpKey(req)}:${String(req.user._id)}` : buildIpKey(req),
  handler: createJsonRateLimitHandler(
    'Too many resource submissions. Please wait before uploading another resource.',
  ),
})

export const borrowCreateRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) =>
    req.user?._id ? `${buildIpKey(req)}:${String(req.user._id)}` : buildIpKey(req),
  handler: createJsonRateLimitHandler(
    'Too many borrow requests. Please wait before submitting another request.',
  ),
})
