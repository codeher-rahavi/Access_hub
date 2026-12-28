import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import mongoose from 'mongoose'
import { errorMiddleware } from './middleware/errorMiddleware.js'
import { notFoundMiddleware } from './middleware/notFoundMiddleware.js'
import { getAllowedOrigins } from './middleware/csrfMiddleware.js'
import authRoutes from './routes/authRoutes.js'
import borrowRequestRoutes from './routes/borrowRequestRoutes.js'
import resourceRoutes from './routes/resourceRoutes.js'

const app = express()

const allowedOrigins = getAllowedOrigins()

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true)
      }
      const corsErr = new Error('Origin not allowed by CORS')
      corsErr.statusCode = 403
      return callback(corsErr)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'X-Requested-With',
      'X-CSRF-Token',
    ],
  }),
)

app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))
app.use(cookieParser())

const DB_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
}

app.get('/api/health', (req, res) => {
  const readyState = mongoose.connection.readyState
  res.status(200).json({
    success: true,
    status: 'ok',
    service: 'accesshub-api',
    environment: process.env.NODE_ENV || 'development',
    database: {
      name: mongoose.connection.name || 'AccessHub',
      state: DB_STATES[readyState] || 'unknown',
    },
    timestamp: new Date().toISOString(),
  })
})

app.use('/api/auth', authRoutes)
app.use('/api/resources', resourceRoutes)
app.use('/api/borrow-requests', borrowRequestRoutes)

app.use(notFoundMiddleware)
app.use(errorMiddleware)

export default app
