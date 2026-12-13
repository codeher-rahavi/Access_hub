import mongoose from 'mongoose'

const TARGET_DB_NAME = 'AccessHub'

export async function connectDB() {
  const mongoUri = process.env.MONGODB_URI?.trim()

  if (!mongoUri) {
    throw new Error(
      'MONGODB_URI is not defined. Please configure MONGODB_URI in server/.env.',
    )
  }

  try {
    const conn = await mongoose.connect(mongoUri, {
      dbName: TARGET_DB_NAME,
      serverSelectionTimeoutMS: 5000,
    })

    console.log(
      `[db] Connected to MongoDB host="${conn.connection.host}" database="${conn.connection.name}"`,
    )
    return conn
  } catch (error) {
    throw new Error(
      `MongoDB connection failed for database "${TARGET_DB_NAME}": ${error.message}`,
    )
  }
}
