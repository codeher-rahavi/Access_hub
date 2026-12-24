import mongoose from 'mongoose'

export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI?.trim()
  const dbName = process.env.DB_NAME?.trim()
  const environment = process.env.NODE_ENV || 'development'

  if (!mongoUri) {
    throw new Error('MONGODB_URI is not defined.')
  }

  if (!dbName) {
    throw new Error('DB_NAME is not defined.')
  }

  // Prevent accidental connection to the wrong database.
  if (environment === 'test' && dbName !== 'AccessHub_Test') {
    throw new Error('Test environment must use AccessHub_Test.')
  }

  if (environment !== 'test' && dbName !== 'AccessHub') {
    throw new Error('Development environment must use AccessHub.')
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      dbName,
      serverSelectionTimeoutMS: 5000,
    })

    console.log(
      `[db] Connected to MongoDB host="${conn.connection.host}" database="${conn.connection.name}" environment="${environment}"`,
    )

    return conn
  } catch (error) {
    throw new Error(
      `MongoDB connection failed for database "${dbName}": ${error.message}`,
    )
  }
}
