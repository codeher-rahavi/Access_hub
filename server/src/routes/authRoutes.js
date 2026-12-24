import { Router } from 'express'
import {
  forgotPassword,
  getCurrentUser,
  loginUser,
  logoutUser,
  refreshSession,
  registerStudent,
  resetPassword,
  sendVerificationOtp,
  verifyEmailOtp,
  verifyResetOtp,
} from '../controllers/authController.js'
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js'
import { verifyOriginAndCsrf } from '../middleware/csrfMiddleware.js'
import {
  loginRateLimiter,
  otpRequestRateLimiter,
  otpVerifyRateLimiter,
  registerRateLimiter,
} from '../middleware/rateLimitMiddleware.js'

const authRoutes = Router()

authRoutes.post('/register', registerRateLimiter, registerStudent)
authRoutes.post('/send-otp', otpRequestRateLimiter, sendVerificationOtp)
authRoutes.post('/verify-otp', otpVerifyRateLimiter, verifyEmailOtp)
authRoutes.post('/login', loginRateLimiter, loginUser)
authRoutes.post('/refresh', verifyOriginAndCsrf, refreshSession)
authRoutes.post('/logout', verifyOriginAndCsrf, logoutUser)
authRoutes.get('/me', authenticateUser, getCurrentUser)
authRoutes.get(
  '/manager-check',
  authenticateUser,
  authorizeRoles('manager'),
  (req, res) => {
    res.status(200).json({
      success: true,
      role: req.user.role,
    })
  },
)

authRoutes.post('/forgot-password', otpRequestRateLimiter, forgotPassword)
authRoutes.post('/verify-reset-otp', otpVerifyRateLimiter, verifyResetOtp)
authRoutes.post('/reset-password', otpVerifyRateLimiter, resetPassword)

export default authRoutes
