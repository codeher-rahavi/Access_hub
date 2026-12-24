import crypto from 'node:crypto'
import jwt from 'jsonwebtoken'

export function getRefreshCookieName() {
  return process.env.NODE_ENV === 'test' ? 'accesshub_test_rt' : 'accesshub_rt'
}

export function getCsrfCookieName() {
  return process.env.NODE_ENV === 'test' ? 'accesshub_test_csrf' : 'accesshub_csrf'
}

const DEFAULT_ACCESS_EXPIRES_IN = '15m'
const DEFAULT_REFRESH_DAYS = 7
const EPHEMERAL_DEV_JWT_SECRET = crypto.randomBytes(32).toString('hex')

function getJwtAccessSecret() {
  const configured = process.env.JWT_ACCESS_SECRET
  if (configured && configured.length >= 16) {
    return configured
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_ACCESS_SECRET must be configured in production.')
  }
  return EPHEMERAL_DEV_JWT_SECRET
}

export function getAccessTokenExpiry() {
  return process.env.JWT_ACCESS_EXPIRES_IN || DEFAULT_ACCESS_EXPIRES_IN
}

export function getRefreshSessionTtlMs(rememberMe = false) {
  const baseDays = Number(process.env.REFRESH_TOKEN_EXPIRES_DAYS) || DEFAULT_REFRESH_DAYS
  const effectiveDays = rememberMe ? Math.max(baseDays, 14) : baseDays
  return effectiveDays * 24 * 60 * 60 * 1000
}

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    },
    getJwtAccessSecret(),
    {
      expiresIn: getAccessTokenExpiry(),
      issuer: 'accesshub-api',
    },
  )
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtAccessSecret(), {
    issuer: 'accesshub-api',
  })
}

export function generateRefreshToken() {
  return crypto.randomBytes(48).toString('base64url')
}

export function generateCsrfToken() {
  return crypto.randomBytes(24).toString('hex')
}

export function hashRefreshToken(rawToken) {
  if (typeof rawToken !== 'string' || rawToken.length === 0) {
    throw new Error('Refresh token must be a non-empty string.')
  }
  return crypto.createHash('sha256').update(rawToken).digest('hex')
}

function isSecureCookieEnvironment() {
  return process.env.NODE_ENV === 'production'
}

export function setAuthCookies(res, { refreshToken, refreshMaxAgeMs, csrfToken }) {
  const secure = isSecureCookieEnvironment()

  res.cookie(getRefreshCookieName(), refreshToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: refreshMaxAgeMs,
  })

  if (csrfToken) {
    res.cookie(getCsrfCookieName(), csrfToken, {
      httpOnly: false,
      secure,
      sameSite: 'lax',
      path: '/',
      maxAge: refreshMaxAgeMs,
    })
  }
}

export function clearAuthCookies(res) {
  const secure = isSecureCookieEnvironment()

  res.clearCookie(getRefreshCookieName(), {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/auth',
  })

  res.clearCookie(getCsrfCookieName(), {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
  })
}
