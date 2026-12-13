import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import mongoose from 'mongoose'
import { errorMiddleware } from './middleware/errorMiddleware.js'
import { notFoundMiddleware } from './middleware/notFoundMiddleware.js'
import authRoutes from './routes/authRoutes.js'

const app = express()

const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173'

app.use(
  cors({
    origin: allowedOrigin,
    credentials: true,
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

app.use(notFoundMiddleware)
app.use(errorMiddleware)

export default app
