import { Router } from 'express'
import {
  approveBorrowRequestHandler,
  cancelBorrowRequestHandler,
  confirmBorrowHandoverHandler,
  createBorrowRequestHandler,
  getBorrowRequestByIdHandler,
  listIncomingBorrowRequestsHandler,
  listMyBorrowRequestsHandler,
  rejectBorrowRequestHandler,
} from '../controllers/borrowRequestController.js'
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js'
import { borrowCreateRateLimiter } from '../middleware/rateLimitMiddleware.js'

const borrowRequestRoutes = Router()

borrowRequestRoutes.use(authenticateUser)
borrowRequestRoutes.use(authorizeRoles('student'))

borrowRequestRoutes.post(
  '/',
  borrowCreateRateLimiter,
  createBorrowRequestHandler,
)
borrowRequestRoutes.get('/my', listMyBorrowRequestsHandler)
borrowRequestRoutes.get('/incoming', listIncomingBorrowRequestsHandler)
borrowRequestRoutes.get('/:id', getBorrowRequestByIdHandler)
borrowRequestRoutes.patch('/:id/approve', approveBorrowRequestHandler)
borrowRequestRoutes.patch('/:id/reject', rejectBorrowRequestHandler)
borrowRequestRoutes.patch('/:id/cancel', cancelBorrowRequestHandler)
borrowRequestRoutes.patch('/:id/confirm-handover', confirmBorrowHandoverHandler)

export default borrowRequestRoutes
