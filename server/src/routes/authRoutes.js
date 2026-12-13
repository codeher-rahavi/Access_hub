import { Router } from 'express'
import { registerStudent } from '../controllers/authController.js'

const authRoutes = Router()

authRoutes.post('/register', registerStudent)

export default authRoutes
