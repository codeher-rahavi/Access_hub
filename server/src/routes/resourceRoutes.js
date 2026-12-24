import { Router } from 'express'
import {
  createResource,
  getResourceById,
  listResources,
  streamResourceCover,
  streamResourceDocument,
} from '../controllers/resourceController.js'
import {
  authenticateUser,
  authorizeRoles,
} from '../middleware/authMiddleware.js'
import { resourceCreateRateLimiter } from '../middleware/rateLimitMiddleware.js'
import { createResourceUploadMiddleware } from '../middleware/uploadMiddleware.js'

const resourceRoutes = Router()
const uploadResourceFiles = createResourceUploadMiddleware()

resourceRoutes.use(authenticateUser)

resourceRoutes.post(
  '/',
  authorizeRoles('student'),
  resourceCreateRateLimiter,
  uploadResourceFiles,
  createResource,
)
resourceRoutes.get('/', listResources)
resourceRoutes.get('/:id', getResourceById)
resourceRoutes.get('/:id/cover', streamResourceCover)
resourceRoutes.get('/:id/document', streamResourceDocument)

export default resourceRoutes
