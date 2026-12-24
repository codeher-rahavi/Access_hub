import './config/loadEnv.js'
import mongoose from 'mongoose'
import app from './app.js'
import { connectDB } from './config/db.js'

const PORT = Number(process.env.PORT) || 8000

let httpServer = null

async function startServer() {
  try {
    await connectDB()

    httpServer = app.listen(PORT, () => {
      console.log(
        `[server] AccessHub backend listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`,
      )
    })
  } catch (error) {
    console.error(`[startup] ${error.message}`)
    process.exit(1)
  }
}

async function shutdown(signal) {
  console.log(`[server] Received ${signal}. Closing gracefully...`)
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve))
  }
  await mongoose.connection.close()
  process.exit(0)
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))

process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled promise rejection:', reason)
  process.exit(1)
})

startServer()
