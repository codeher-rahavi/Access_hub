import { getCsrfCookieName } from '../utils/tokenUtils.js'

export function getAllowedOrigins() {
  const configured = process.env.CLIENT_URL || 'http://localhost:5173'
  const origins = configured
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)

  if (
    process.env.NODE_ENV === 'test' &&
    !origins.includes('http://localhost:5174')
  ) {
    origins.push('http://localhost:5174')
  }

  return origins
}

export function verifyOriginAndCsrf(req, res, next) {
  const allowedOrigins = getAllowedOrigins()
  const requestOrigin = req.get('origin')
  const requestReferer = req.get('referer')

  if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
    return res.status(403).json({
      success: false,
      code: 'ORIGIN_NOT_ALLOWED',
      message: 'Cross-origin request rejected.',
    })
  }

  if (!requestOrigin && requestReferer) {
    try {
      const refererOrigin = new URL(requestReferer).origin
      if (!allowedOrigins.includes(refererOrigin)) {
        return res.status(403).json({
          success: false,
          code: 'ORIGIN_NOT_ALLOWED',
          message: 'Cross-origin referer rejected.',
        })
      }
    } catch {
      return res.status(403).json({
        success: false,
        code: 'INVALID_REFERER',
        message: 'Invalid request referer.',
      })
    }
  }

  // Require an explicit SPA header so simple cross-site HTML forms cannot trigger cookie mutations.
  const hasCustomHeader = req.get('x-requested-with') === 'AccessHub'
  const csrfHeader = req.get('x-csrf-token')
  const csrfCookie = req.cookies?.[getCsrfCookieName()]
  const hasMatchingCsrfToken =
    Boolean(csrfHeader) && Boolean(csrfCookie) && csrfHeader === csrfCookie

  if (!hasCustomHeader && !hasMatchingCsrfToken) {
    return res.status(403).json({
      success: false,
      code: 'CSRF_VALIDATION_FAILED',
      message: 'Missing required CSRF protection header.',
    })
  }

  return next()
}
