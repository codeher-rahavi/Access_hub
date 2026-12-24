import RefreshSession from '../models/RefreshSession.js'
import User from '../models/User.js'
import { issueAndSendOtp, verifyOtpRecord } from '../services/otpService.js'
import {
  INSTITUTIONAL_DOMAIN,
  STUDENT_EMAIL_FORMAT,
  isValidInstitutionalEmail,
  isValidStudentEmail,
  normalizeEmail,
} from '../utils/emailValidation.js'
import { hashPassword, verifyPassword } from '../utils/passwordUtils.js'
import {
  clearAuthCookies,
  generateCsrfToken,
  generateRefreshToken,
  getRefreshCookieName,
  getRefreshSessionTtlMs,
  hashRefreshToken,
  setAuthCookies,
  signAccessToken,
} from '../utils/tokenUtils.js'

const ALLOWED_ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Graduate',
]

const ALLOWED_REGISTRATION_FIELDS = new Set([
  'fullName',
  'email',
  'department',
  'academicYear',
  'password',
  'confirmPassword',
])

// Valid bcrypt hash used to keep login timing uniform when user is absent
const DUMMY_PASSWORD_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKcEe.6R9N7Y1uJ5t8Q2b4xK7mP8wZ0r1yF2e'

function toSafeUser(userDoc) {
  const obj =
    typeof userDoc?.toJSON === 'function' ? userDoc.toJSON() : { ...userDoc }
  delete obj.passwordHash
  return obj
}

async function issueAuthSession(res, user, rememberMe = false) {
  const ttlMs = getRefreshSessionTtlMs(rememberMe)
  const rawRefreshToken = generateRefreshToken()
  const tokenHash = hashRefreshToken(rawRefreshToken)
  const expiresAt = new Date(Date.now() + ttlMs)

  const session = await RefreshSession.create({
    userId: user._id,
    tokenHash,
    expiresAt,
    revokedAt: null,
    replacedBySessionId: null,
  })

  const csrfToken = generateCsrfToken()
  setAuthCookies(res, {
    refreshToken: rawRefreshToken,
    refreshMaxAgeMs: ttlMs,
    csrfToken,
  })

  const accessToken = signAccessToken(user)
  return { accessToken, session }
}

export function validateRegistrationPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      isValid: false,
      errors: { body: 'Request body must be a JSON object.' },
    }
  }

  const keys = Object.keys(body)
  const unexpectedKeys = keys.filter(
    (key) => !ALLOWED_REGISTRATION_FIELDS.has(key),
  )

  if (unexpectedKeys.length > 0) {
    const errors = {}
    if (unexpectedKeys.includes('role')) {
      errors.role = 'Role assignment is not allowed during public registration.'
    } else {
      errors.fields = 'Unexpected field(s) in registration request.'
    }
    return { isValid: false, errors }
  }

  const errors = {}

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
  if (!fullName) {
    errors.fullName = 'Full name is required.'
  } else if (fullName.length > 120) {
    errors.fullName = 'Full name must be 120 characters or fewer.'
  }

  const normalizedEmail =
    typeof body.email === 'string' ? normalizeEmail(body.email) : ''
  if (!normalizedEmail) {
    errors.email = 'Institutional email address is required.'
  } else if (!isValidStudentEmail(normalizedEmail)) {
    errors.email = `Student email must follow ${STUDENT_EMAIL_FORMAT}.`
  }

  const department =
    typeof body.department === 'string' ? body.department.trim() : ''
  if (!department) {
    errors.department = 'Department is required.'
  } else if (department.length > 100) {
    errors.department = 'Department must be 100 characters or fewer.'
  }

  const academicYear =
    typeof body.academicYear === 'string' ? body.academicYear.trim() : ''
  if (!academicYear) {
    errors.academicYear = 'Academic year is required.'
  } else if (!ALLOWED_ACADEMIC_YEARS.includes(academicYear)) {
    errors.academicYear = `Academic year must be one of: ${ALLOWED_ACADEMIC_YEARS.join(', ')}.`
  }

  const password = typeof body.password === 'string' ? body.password : ''
  if (!password) {
    errors.password = 'Password is required.'
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.'
  } else if (password.length > 128) {
    errors.password = 'Password must be 128 characters or fewer.'
  }

  const confirmPassword =
    typeof body.confirmPassword === 'string' ? body.confirmPassword : ''
  if (!confirmPassword) {
    errors.confirmPassword = 'Password confirmation is required.'
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      fullName,
      email: normalizedEmail,
      department,
      academicYear,
      password,
    },
  }
}

export async function registerStudent(req, res, next) {
  try {
    const validation = validateRegistrationPayload(req.body)
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed. Please review the submitted fields.',
        errors: validation.errors,
      })
    }

    const { fullName, email, department, academicYear, password } =
      validation.sanitized

    const existingUser = await User.findOne({ email }).select('_id').lean()
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this institutional email is already registered.',
      })
    }

    const passwordHash = await hashPassword(password)

    // Public registration strictly enforces student role and unverified initial state.
    const createdUser = await User.create({
      fullName,
      email,
      passwordHash,
      role: 'student',
      isVerified: false,
      standing: 'Active',
      department,
      academicYear,
      tokenVersion: 0,
    })

    const safeUser = toSafeUser(createdUser)

    const otpOutcome = await issueAndSendOtp({
      user: createdUser,
      purpose: 'email_verification',
    })

    if (!otpOutcome.sent) {
      return res.status(201).json({
        success: true,
        otpSent: false,
        requiresOtpResend: true,
        message:
          'Your student account was created, but we could not send the verification email yet. Please use Resend Verification Code.',
        user: safeUser,
      })
    }

    return res.status(201).json({
      success: true,
      otpSent: true,
      requiresOtpResend: false,
      retryAfterSeconds: otpOutcome.retryAfterSeconds,
      message:
        'Account created successfully! Verification code sent to your institutional email.',
      user: safeUser,
    })
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this institutional email is already registered.',
      })
    }

    if (error?.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid registration data.',
      })
    }

    return next(error)
  }
}

export async function sendVerificationOtp(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : ''

    if (!normalizedEmail || !isValidInstitutionalEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: `Please enter a valid @${INSTITUTIONAL_DOMAIN} institutional email address.`,
      })
    }

    const user = await User.findOne({ email: normalizedEmail })
    if (!user || user.isVerified || user.standing === 'Suspended') {
      // Avoid enumerating whether an email exists or is already verified.
      return res.status(200).json({
        success: true,
        otpSent: true,
        message:
          'If an eligible unverified account exists for this institutional email, a verification code has been sent.',
      })
    }

    const otpOutcome = await issueAndSendOtp({
      user,
      purpose: 'email_verification',
    })

    if (otpOutcome.cooldownActive) {
      return res.status(429).json({
        success: false,
        code: 'RESEND_COOLDOWN',
        retryAfterSeconds: otpOutcome.retryAfterSeconds,
        message: otpOutcome.message,
      })
    }

    if (!otpOutcome.sent) {
      return res.status(503).json({
        success: false,
        code: otpOutcome.reason || 'SMTP_DELIVERY_FAILED',
        message: otpOutcome.message,
      })
    }

    return res.status(200).json({
      success: true,
      otpSent: true,
      retryAfterSeconds: otpOutcome.retryAfterSeconds,
      message:
        'A fresh 6-digit verification code has been sent to your institutional email.',
    })
  } catch (error) {
    return next(error)
  }
}

export async function verifyEmailOtp(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : ''
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : ''

    if (!normalizedEmail || !isValidInstitutionalEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_EMAIL',
        message: `Please provide a valid @${INSTITUTIONAL_DOMAIN} institutional email address.`,
      })
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_OTP_FORMAT',
        message: 'Please enter all 6 numeric digits of your verification code.',
      })
    }

    const user = await User.findOne({ email: normalizedEmail })
    if (!user || user.isVerified) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_OTP',
        message: 'Invalid or expired verification code. Request a new code to continue.',
      })
    }

    if (user.standing === 'Suspended') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended. Please contact campus administration.',
      })
    }

    const result = await verifyOtpRecord({
      email: normalizedEmail,
      otp,
      purpose: 'email_verification',
      consumeOnSuccess: true,
    })

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        code: result.code,
        message: result.message,
      })
    }

    user.isVerified = true
    await user.save()

    return res.status(200).json({
      success: true,
      message: 'Institutional email verified successfully. You can now sign in.',
    })
  } catch (error) {
    return next(error)
  }
}

export async function loginUser(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const rememberMe = Boolean(req.body?.rememberMe)

    const errors = {}
    if (!normalizedEmail || !isValidInstitutionalEmail(normalizedEmail)) {
      errors.email = `Please enter a valid @${INSTITUTIONAL_DOMAIN} institutional email address.`
    }
    if (!password) {
      errors.password = 'Please enter your password.'
    } else if (password.length > 128) {
      errors.password = 'Password must be 128 characters or fewer.'
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed. Please review your credentials.',
        errors,
      })
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash')
    const passwordMatches = user
      ? await verifyPassword(password, user.passwordHash)
      : await verifyPassword(password, DUMMY_PASSWORD_HASH).then(() => false)

    if (!user || !passwordMatches) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid institutional email or password.',
      })
    }

    if (user.standing === 'Suspended') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended. Please contact campus administration.',
      })
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your institutional email before signing in.',
      })
    }

    user.lastLoginAt = new Date()
    await user.save()

    const { accessToken } = await issueAuthSession(res, user, rememberMe)

    return res.status(200).json({
      success: true,
      message: 'Signed in successfully.',
      accessToken,
      user: toSafeUser(user),
    })
  } catch (error) {
    return next(error)
  }
}

export async function refreshSession(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[getRefreshCookieName()]
    if (!rawRefreshToken) {
      clearAuthCookies(res)
      return res.status(401).json({
        success: false,
        code: 'NO_REFRESH_SESSION',
        message: 'No active session found. Please sign in.',
      })
    }

    const tokenHash = hashRefreshToken(rawRefreshToken)
    const session = await RefreshSession.findOne({ tokenHash }).select('+tokenHash')

    if (!session) {
      clearAuthCookies(res)
      return res.status(401).json({
        success: false,
        code: 'INVALID_REFRESH_SESSION',
        message: 'Invalid or expired session. Please sign in again.',
      })
    }

    const now = new Date()

    // Reuse detection: if a previously rotated/revoked token is replayed, revoke all user sessions.
    if (session.revokedAt) {
      await RefreshSession.updateMany(
        { userId: session.userId, revokedAt: null },
        { $set: { revokedAt: now } },
      )
      clearAuthCookies(res)
      return res.status(401).json({
        success: false,
        code: 'REFRESH_TOKEN_REUSED',
        message: 'Session security check failed. Please sign in again.',
      })
    }

    if (session.expiresAt <= now) {
      await RefreshSession.updateOne(
        { _id: session._id, revokedAt: null },
        { $set: { revokedAt: now } },
      )
      clearAuthCookies(res)
      return res.status(401).json({
        success: false,
        code: 'REFRESH_SESSION_EXPIRED',
        message: 'Your session has expired. Please sign in again.',
      })
    }

    const user = await User.findById(session.userId)
    if (!user || !user.isVerified || user.standing === 'Suspended') {
      await RefreshSession.updateMany(
        { userId: session.userId, revokedAt: null },
        { $set: { revokedAt: now } },
      )
      clearAuthCookies(res)
      return res.status(user?.standing === 'Suspended' ? 403 : 401).json({
        success: false,
        code: user?.standing === 'Suspended' ? 'ACCOUNT_SUSPENDED' : 'SESSION_INVALID',
        message:
          user?.standing === 'Suspended'
            ? 'Your account has been suspended.'
            : 'Session is no longer valid. Please sign in again.',
      })
    }

    // Atomically revoke current session before issuing replacement to handle concurrent refresh calls safely.
    const revoked = await RefreshSession.findOneAndUpdate(
      { _id: session._id, revokedAt: null },
      { $set: { revokedAt: now } },
      { new: true },
    )

    if (!revoked) {
      clearAuthCookies(res)
      return res.status(401).json({
        success: false,
        code: 'SESSION_ROTATED',
        message: 'Session has already been rotated. Please sign in again.',
      })
    }

    const remainingMs = session.expiresAt.getTime() - now.getTime()
    const newRawToken = generateRefreshToken()
    const newTokenHash = hashRefreshToken(newRawToken)
    const newSession = await RefreshSession.create({
      userId: user._id,
      tokenHash: newTokenHash,
      expiresAt: new Date(now.getTime() + remainingMs),
      revokedAt: null,
      replacedBySessionId: null,
    })

    await RefreshSession.updateOne(
      { _id: session._id },
      { $set: { replacedBySessionId: newSession._id } },
    )

    const csrfToken = generateCsrfToken()
    setAuthCookies(res, {
      refreshToken: newRawToken,
      refreshMaxAgeMs: Math.max(remainingMs, 60_000),
      csrfToken,
    })

    const accessToken = signAccessToken(user)
    return res.status(200).json({
      success: true,
      accessToken,
      user: toSafeUser(user),
    })
  } catch (error) {
    return next(error)
  }
}

export async function logoutUser(req, res, next) {
  try {
    const rawRefreshToken = req.cookies?.[getRefreshCookieName()]
    if (rawRefreshToken) {
      const tokenHash = hashRefreshToken(rawRefreshToken)
      await RefreshSession.updateMany(
        { tokenHash, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      )
    }

    clearAuthCookies(res)
    return res.status(200).json({
      success: true,
      message: 'Signed out successfully.',
    })
  } catch (error) {
    return next(error)
  }
}

export async function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: toSafeUser(req.user),
  })
}

export async function forgotPassword(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : ''

    if (!normalizedEmail || !isValidInstitutionalEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: `Please enter a valid @${INSTITUTIONAL_DOMAIN} institutional email address.`,
      })
    }

    const user = await User.findOne({ email: normalizedEmail })
    if (!user || !user.isVerified || user.standing === 'Suspended') {
      // Non-enumerating safe response
      return res.status(200).json({
        success: true,
        message:
          'If a verified account exists for this institutional email, a password reset code has been sent.',
      })
    }

    const otpOutcome = await issueAndSendOtp({
      user,
      purpose: 'password_reset',
    })

    if (otpOutcome.cooldownActive) {
      return res.status(429).json({
        success: false,
        code: 'RESEND_COOLDOWN',
        retryAfterSeconds: otpOutcome.retryAfterSeconds,
        message: otpOutcome.message,
      })
    }

    if (!otpOutcome.sent) {
      return res.status(503).json({
        success: false,
        code: otpOutcome.reason || 'SMTP_DELIVERY_FAILED',
        message: otpOutcome.message,
      })
    }

    return res.status(200).json({
      success: true,
      retryAfterSeconds: otpOutcome.retryAfterSeconds,
      message:
        'If a verified account exists for this institutional email, a password reset code has been sent.',
    })
  } catch (error) {
    return next(error)
  }
}

export async function verifyResetOtp(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : ''
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : ''

    if (!normalizedEmail || !isValidInstitutionalEmail(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_EMAIL',
        message: `Please provide a valid @${INSTITUTIONAL_DOMAIN} institutional email address.`,
      })
    }

    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({
        success: false,
        code: 'INVALID_OTP_FORMAT',
        message: 'Please enter all 6 numeric digits of your reset code.',
      })
    }

    const user = await User.findOne({ email: normalizedEmail })
    if (!user || !user.isVerified || user.standing === 'Suspended') {
      return res.status(400).json({
        success: false,
        code: 'INVALID_OTP',
        message: 'Invalid or expired reset code. Request a new code to continue.',
      })
    }

    const result = await verifyOtpRecord({
      email: normalizedEmail,
      otp,
      purpose: 'password_reset',
      consumeOnSuccess: false,
    })

    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        code: result.code,
        message: result.message,
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Reset code verified. Please choose your new password.',
    })
  } catch (error) {
    return next(error)
  }
}

export async function resetPassword(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : ''
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : ''
    const newPassword =
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
    const confirmPassword =
      typeof req.body?.confirmPassword === 'string'
        ? req.body.confirmPassword
        : ''

    const errors = {}
    if (!normalizedEmail || !isValidInstitutionalEmail(normalizedEmail)) {
      errors.email = `Please provide a valid @${INSTITUTIONAL_DOMAIN} institutional email address.`
    }
    if (!/^\d{6}$/.test(otp)) {
      errors.otp = 'Please provide the 6-digit password reset code.'
    }
    if (!newPassword) {
      errors.newPassword = 'New password is required.'
    } else if (newPassword.length < 8) {
      errors.newPassword = 'New password must be at least 8 characters long.'
    } else if (newPassword.length > 128) {
      errors.newPassword = 'New password must be 128 characters or fewer.'
    }
    if (!confirmPassword) {
      errors.confirmPassword = 'Password confirmation is required.'
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.'
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed. Please review the submitted fields.',
        errors,
      })
    }

    const user = await User.findOne({ email: normalizedEmail })
    if (!user || !user.isVerified || user.standing === 'Suspended') {
      return res.status(400).json({
        success: false,
        code: 'INVALID_OTP',
        message: 'Invalid or expired reset code. Request a new code to continue.',
      })
    }

    const verification = await verifyOtpRecord({
      email: normalizedEmail,
      otp,
      purpose: 'password_reset',
      consumeOnSuccess: true,
    })

    if (!verification.ok) {
      return res.status(verification.status).json({
        success: false,
        code: verification.code,
        message: verification.message,
      })
    }

    user.passwordHash = await hashPassword(newPassword)
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
    await user.save()

    // Invalidate every existing refresh session after password reset.
    await RefreshSession.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    )
    clearAuthCookies(res)

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully. Please sign in with your new password.',
    })
  } catch (error) {
    return next(error)
  }
}
