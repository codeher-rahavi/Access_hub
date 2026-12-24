import mongoose from 'mongoose'

const refreshSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
    },
    tokenHash: {
      type: String,
      required: [true, 'Refresh token hash is required.'],
      select: false,
    },
    expiresAt: {
      type: Date,
      required: [true, 'Session expiration date is required.'],
    },
    revokedAt: {
      type: Date,
      default: null,
    },
    replacedBySessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'RefreshSession',
      default: null,
    },
  },
  {
    collection: 'refresh_sessions',
    timestamps: true,
    autoIndex: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret.tokenHash
        return ret
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.tokenHash
        return ret
      },
    },
  },
)

refreshSessionSchema.index(
  { tokenHash: 1 },
  { unique: true, name: 'refresh_sessions_token_unique' },
)
refreshSessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0, name: 'refresh_sessions_ttl' },
)
refreshSessionSchema.index(
  { userId: 1, revokedAt: 1 },
  { name: 'refresh_sessions_user_revoked' },
)

const RefreshSession =
  mongoose.models.RefreshSession ||
  mongoose.model('RefreshSession', refreshSessionSchema)

export default RefreshSession
