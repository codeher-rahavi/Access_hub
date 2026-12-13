import mongoose from 'mongoose'
import {
  INSTITUTIONAL_DOMAIN,
  isValidInstitutionalEmail,
  normalizeEmail,
} from '../utils/emailValidation.js'

export const USER_ROLES = ['student', 'manager']
export const USER_STANDINGS = ['Active', 'Restricted', 'Suspended']

const notificationsSchema = new mongoose.Schema(
  {
    borrowAndHandover: {
      type: Boolean,
      default: true,
    },
    returnReminders: {
      type: Boolean,
      default: true,
    },
    messagingDigest: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false },
)

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required.'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Institutional email is required.'],
      trim: true,
      lowercase: true,
      set: normalizeEmail,
      validate: {
        validator: isValidInstitutionalEmail,
        message: `Email must be a valid @${INSTITUTIONAL_DOMAIN} institutional address.`,
      },
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required.'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: USER_ROLES,
        message: 'Role must be either student or manager.',
      },
      default: 'student',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    standing: {
      type: String,
      enum: {
        values: USER_STANDINGS,
        message: 'Standing must be Active, Restricted, or Suspended.',
      },
      default: 'Active',
    },
    department: {
      type: String,
      trim: true,
      required: [
        function isDepartmentRequired() {
          return this.role === 'student'
        },
        'Department is required for student accounts.',
      ],
    },
    academicYear: {
      type: String,
      trim: true,
      required: [
        function isAcademicYearRequired() {
          return this.role === 'student'
        },
        'Academic year is required for student accounts.',
      ],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    pickupLocation: {
      type: String,
      trim: true,
      default: '',
    },
    notifications: {
      type: notificationsSchema,
      default: () => ({}),
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: 'users',
    timestamps: true,
    autoIndex: false,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash
        return ret
      },
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.passwordHash
        return ret
      },
    },
  },
)

// Defined on the schema for explicit later creation; autoIndex: false prevents
// Mongoose from creating or synchronizing indexes automatically during startup.
userSchema.index({ email: 1 }, { unique: true, name: 'users_email_unique' })

const User = mongoose.models.User || mongoose.model('User', userSchema)

export default User
