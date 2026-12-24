import User from '../models/User.js'
import { verifyAccessToken } from '../utils/tokenUtils.js'

export async function authenticateUser(req, res, next) {
  try {
    const authHeader = req.get('authorization') || ''
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required.',
      })
    }

    const token = authHeader.slice(7).trim()
    if (!token) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required.',
      })
    }

    let decoded
    try {
      decoded = verifyAccessToken(token)
    } catch (error) {
      const isExpired = error?.name === 'TokenExpiredError'
      return res.status(401).json({
        success: false,
        code: isExpired ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN',
        message: isExpired
          ? 'Access token expired. Please refresh your session.'
          : 'Invalid authentication token.',
      })
    }

    if (!decoded?.sub) {
      return res.status(401).json({
        success: false,
        code: 'INVALID_TOKEN',
        message: 'Invalid authentication token.',
      })
    }

    const user = await User.findById(decoded.sub)
    if (!user) {
      return res.status(401).json({
        success: false,
        code: 'USER_NOT_FOUND',
        message: 'Authenticated account no longer exists.',
      })
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      return res.status(401).json({
        success: false,
        code: 'SESSION_REVOKED',
        message: 'Your session is no longer valid. Please sign in again.',
      })
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Please verify your institutional email before continuing.',
      })
    }

    if (user.standing === 'Suspended') {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_SUSPENDED',
        message: 'Your account has been suspended.',
      })
    }

    req.user = user
    req.auth = decoded
    return next()
  } catch (error) {
    return next(error)
  }
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        code: 'AUTH_REQUIRED',
        message: 'Authentication required.',
      })
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        code: 'FORBIDDEN_ROLE',
        message: 'You do not have permission to access this resource.',
      })
    }

    return next()
  }
}
