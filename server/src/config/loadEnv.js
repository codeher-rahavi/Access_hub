import dotenv from 'dotenv'

if (process.env.NODE_ENV !== 'test' && !process.env.MONGODB_URI) {
  dotenv.config()
}
