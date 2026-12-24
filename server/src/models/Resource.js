import crypto from 'node:crypto'
import mongoose from 'mongoose'
import User from './User.js'

export const RESOURCE_FORMATS = ['physical', 'digital']

export const PHYSICAL_RESOURCE_TYPES = [
  'Physical Textbook',
  'Handwritten Notes',
  'Lab Manual',
]

export const DIGITAL_RESOURCE_TYPES = [
  'Notes',
  'Textbook',
  'Question Paper',
  'Reference Material',
  'Study Notes (PDF)',
  'Research Article',
  'Digital Textbook',
]

export const RESOURCE_TYPES = [
  ...PHYSICAL_RESOURCE_TYPES,
  ...DIGITAL_RESOURCE_TYPES,
]

export const RESOURCE_DEPARTMENTS = [
  'Computer Science',
  'Mathematics',
  'Biology & Chemistry',
  'Economics',
  'Physics & Engineering',
  'Engineering',
  'Humanities',
]

export const ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Graduate',
]

export const ACADEMIC_YEAR_BUCKETS = [
  '1st & 2nd Year',
  '3rd & 4th Year',
  'Graduate',
]

export const VISIBILITY_OPTIONS = ['campus', 'department', 'course']

export const PHYSICAL_CONDITIONS = [
  'Excellent / Near-Mint',
  'Good (Light notes)',
  'Fair (Visible wear)',
]

export const LENDING_DURATIONS = [7, 14, 21]

export const AVAILABILITY_STATUSES = [
  'available',
  'due_soon',
  'borrowed',
  'unavailable',
]

export const DIGITAL_PERMISSIONS = ['downloadable', 'view-only']

export const MODERATION_STATUSES = ['published', 'pending_review', 'removed']

export const MAX_COVER_IMAGE_BYTES = 10 * 1024 * 1024
export const COVER_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024
export const DOCUMENT_MIME_TYPES = ['application/pdf']

const SAFE_STORAGE_KEY_REGEX =
  /^(?:covers|documents)\/[a-zA-Z0-9][a-zA-Z0-9_-]{7,127}\.[a-z0-9]{2,8}$/
const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function deriveAcademicYearBucket(academicYear) {
  if (academicYear === '1st Year' || academicYear === '2nd Year') {
    return '1st & 2nd Year'
  }
  if (academicYear === '3rd Year' || academicYear === '4th Year') {
    return '3rd & 4th Year'
  }
  if (academicYear === 'Graduate') {
    return 'Graduate'
  }
  return null
}

export function generateResourceSlug(title) {
  const normalizedBase = String(title || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)

  const prefix = normalizedBase || 'campus-resource'
  const suffix = crypto.randomBytes(4).toString('hex')
  return `${prefix}-${suffix}`
}

function isSafeStorageKey(value) {
  if (typeof value !== 'string') return false
  if (value.includes('..') || value.includes('\\') || value.startsWith('/')) {
    return false
  }
  return SAFE_STORAGE_KEY_REGEX.test(value)
}

function isDefinedValue(value) {
  return value !== undefined && value !== null
}

const coverImageSchema = new mongoose.Schema(
  {
    storageKey: {
      type: String,
      required: [true, 'Cover image storage key is required.'],
      trim: true,
      validate: {
        validator: isSafeStorageKey,
        message: 'Cover image storageKey must be a safe internal storage key.',
      },
    },
    originalName: {
      type: String,
      required: [true, 'Cover image original filename is required.'],
      trim: true,
      maxlength: [255, 'Cover image filename must be 255 characters or fewer.'],
    },
    mimeType: {
      type: String,
      required: [true, 'Cover image MIME type is required.'],
      trim: true,
      lowercase: true,
      enum: {
        values: COVER_IMAGE_MIME_TYPES,
        message: 'Cover image must be JPEG, PNG, or WEBP.',
      },
    },
    sizeBytes: {
      type: Number,
      required: [true, 'Cover image file size is required.'],
      validate: [
        {
          validator(val) {
            return Number.isInteger(val) && val >= 1
          },
          message: 'Cover image size must be a positive integer.',
        },
        {
          validator(val) {
            return val <= MAX_COVER_IMAGE_BYTES
          },
          message: 'Cover image must be 10 MB or smaller.',
        },
      ],
    },
  },
  { _id: false },
)

const documentFileSchema = new mongoose.Schema(
  {
    storageKey: {
      type: String,
      required: [true, 'Document storage key is required.'],
      trim: true,
      validate: {
        validator: isSafeStorageKey,
        message: 'Document storageKey must be a safe internal storage key.',
      },
    },
    originalName: {
      type: String,
      required: [true, 'Document original filename is required.'],
      trim: true,
      maxlength: [255, 'Document filename must be 255 characters or fewer.'],
    },
    mimeType: {
      type: String,
      required: [true, 'Document MIME type is required.'],
      trim: true,
      lowercase: true,
      enum: {
        values: DOCUMENT_MIME_TYPES,
        message: 'Digital documents accept application/pdf only.',
      },
    },
    sizeBytes: {
      type: Number,
      required: [true, 'Document file size is required.'],
      validate: [
        {
          validator(val) {
            return Number.isInteger(val) && val >= 1
          },
          message: 'Document file size must be a positive integer.',
        },
        {
          validator(val) {
            return val <= MAX_DOCUMENT_BYTES
          },
          message: 'PDF document must be 25 MB or smaller.',
        },
      ],
    },
    sha256: {
      type: String,
      required: [true, 'Document SHA-256 checksum is required.'],
      trim: true,
      lowercase: true,
      match: [
        SHA256_HEX_REGEX,
        'Document SHA-256 checksum must be a 64-character hex digest.',
      ],
    },
  },
  { _id: false },
)

function redactInternalStorageKeys(ret) {
  if (ret.coverImage && typeof ret.coverImage === 'object') {
    delete ret.coverImage.storageKey
  }
  if (ret.documentFile && typeof ret.documentFile === 'object') {
    delete ret.documentFile.storageKey
  }
  return ret
}

const resourceSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Resource owner is required.'],
      validate: {
        async validator(value) {
          if (!value || !mongoose.isValidObjectId(value)) return false
          const exists = await User.exists({ _id: value })
          return Boolean(exists)
        },
        message: 'Resource ownerId must reference an existing User.',
      },
    },
    slug: {
      type: String,
      required: [true, 'Resource slug is required.'],
      trim: true,
      lowercase: true,
      match: [SLUG_REGEX, 'Slug must be lowercase and URL-safe.'],
    },
    title: {
      type: String,
      required: [true, 'Resource title is required.'],
      trim: true,
      minlength: [3, 'Resource title must be at least 3 characters.'],
      maxlength: [180, 'Resource title must be 180 characters or fewer.'],
    },
    description: {
      type: String,
      required: [true, 'Resource description is required.'],
      trim: true,
      minlength: [10, 'Resource description must be at least 10 characters.'],
      maxlength: [2000, 'Resource description must be 2000 characters or fewer.'],
    },
    format: {
      type: String,
      required: [true, 'Resource format is required.'],
      enum: {
        values: RESOURCE_FORMATS,
        message: 'Format must be either physical or digital.',
      },
    },
    resourceType: {
      type: String,
      required: [true, 'Resource type is required.'],
      trim: true,
      validate: {
        validator(value) {
          if (this.format === 'physical') {
            return PHYSICAL_RESOURCE_TYPES.includes(value)
          }
          if (this.format === 'digital') {
            return DIGITAL_RESOURCE_TYPES.includes(value)
          }
          return false
        },
        message: 'Resource type is not valid for the selected resource format.',
      },
    },
    department: {
      type: String,
      required: [true, 'Department is required.'],
      trim: true,
      enum: {
        values: RESOURCE_DEPARTMENTS,
        message: 'Department must be a supported academic department.',
      },
    },
    subject: {
      type: String,
      required: [true, 'Subject is required.'],
      trim: true,
      minlength: [2, 'Subject must be at least 2 characters.'],
      maxlength: [120, 'Subject must be 120 characters or fewer.'],
    },
    courseCode: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [30, 'Course code must be 30 characters or fewer.'],
      default: '',
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required.'],
      trim: true,
      enum: {
        values: ACADEMIC_YEARS,
        message: `Academic year must be one of: ${ACADEMIC_YEARS.join(', ')}.`,
      },
    },
    academicYearBucket: {
      type: String,
      required: [true, 'Academic year bucket is required.'],
      enum: {
        values: ACADEMIC_YEAR_BUCKETS,
        message: `Academic year bucket must be one of: ${ACADEMIC_YEAR_BUCKETS.join(', ')}.`,
      },
      validate: {
        validator(value) {
          const expected = deriveAcademicYearBucket(this.academicYear)
          return Boolean(expected) && value === expected
        },
        message: 'academicYearBucket does not match academicYear.',
      },
    },
    authorName: {
      type: String,
      required: [true, 'Author or contributor name is required.'],
      trim: true,
      minlength: [2, 'Author name must be at least 2 characters.'],
      maxlength: [120, 'Author name must be 120 characters or fewer.'],
    },
    editionOrTerm: {
      type: String,
      trim: true,
      maxlength: [80, 'Edition or term must be 80 characters or fewer.'],
      default: '',
    },
    visibility: {
      type: String,
      required: [true, 'Visibility is required.'],
      enum: {
        values: VISIBILITY_OPTIONS,
        message: 'Visibility must be campus, department, or course.',
      },
      default: 'campus',
    },
    integrityAccepted: {
      type: Boolean,
      required: [true, 'Academic integrity confirmation is required.'],
      validate: {
        validator(value) {
          return value === true
        },
        message: 'You must accept the academic integrity confirmation.',
      },
    },

    // Physical-only fields
    condition: {
      type: String,
      trim: true,
      default: undefined,
      required: [
        function isConditionRequired() {
          return this.format === 'physical'
        },
        'Condition is required for physical resources.',
      ],
      validate: [
        {
          validator(value) {
            if (this.format !== 'physical') {
              return !isDefinedValue(value)
            }
            return true
          },
          message: 'Condition is only allowed for physical resources.',
        },
        {
          validator(value) {
            if (this.format !== 'physical' || !isDefinedValue(value)) {
              return true
            }
            return PHYSICAL_CONDITIONS.includes(value)
          },
          message: `Condition must be one of: ${PHYSICAL_CONDITIONS.join(', ')}.`,
        },
      ],
    },
    lendingDurationDays: {
      type: Number,
      default: undefined,
      required: [
        function isLendingDurationRequired() {
          return this.format === 'physical'
        },
        'Lending duration is required for physical resources.',
      ],
      validate: [
        {
          validator(value) {
            if (this.format !== 'physical') {
              return !isDefinedValue(value)
            }
            return true
          },
          message: 'Lending duration is only allowed for physical resources.',
        },
        {
          validator(value) {
            if (this.format !== 'physical' || !isDefinedValue(value)) {
              return true
            }
            return LENDING_DURATIONS.includes(value)
          },
          message: 'Lending duration must be 7, 14, or 21 days.',
        },
      ],
    },
    availableImmediately: {
      type: Boolean,
      default() {
        return this.format === 'physical' ? true : undefined
      },
      validate: {
        validator(value) {
          if (this.format !== 'physical') {
            return !isDefinedValue(value)
          }
          return true
        },
        message: 'availableImmediately is only allowed for physical resources.',
      },
    },
    availabilityStatus: {
      type: String,
      required: [true, 'Availability status is required.'],
      enum: {
        values: AVAILABILITY_STATUSES,
        message: `Availability status must be one of: ${AVAILABILITY_STATUSES.join(', ')}.`,
      },
      default: 'available',
    },
    coverImage: {
      type: coverImageSchema,
      default: undefined,
      validate: {
        validator(value) {
          if (this.format !== 'physical') {
            return !isDefinedValue(value)
          }
          return true
        },
        message: 'Cover image is only allowed for physical resources.',
      },
    },

    // Digital-only fields
    accessPermission: {
      type: String,
      trim: true,
      default: undefined,
      required: [
        function isAccessPermissionRequired() {
          return this.format === 'digital'
        },
        'Access permission is required for digital resources.',
      ],
      validate: [
        {
          validator(value) {
            if (this.format !== 'digital') {
              return !isDefinedValue(value)
            }
            return true
          },
          message: 'Access permission is only allowed for digital resources.',
        },
        {
          validator(value) {
            if (this.format !== 'digital' || !isDefinedValue(value)) {
              return true
            }
            return DIGITAL_PERMISSIONS.includes(value)
          },
          message: 'Access permission must be downloadable or view-only.',
        },
      ],
    },
    documentFile: {
      type: documentFileSchema,
      default: undefined,
      required: [
        function isDocumentFileRequired() {
          return this.format === 'digital'
        },
        'PDF document metadata is required for digital resources.',
      ],
      validate: {
        validator(value) {
          if (this.format !== 'digital') {
            return !isDefinedValue(value)
          }
          return true
        },
        message: 'Document file metadata is only allowed for digital resources.',
      },
    },

    moderationStatus: {
      type: String,
      required: [true, 'Moderation status is required.'],
      enum: {
        values: MODERATION_STATUSES,
        message: `Moderation status must be one of: ${MODERATION_STATUSES.join(', ')}.`,
      },
      default: 'published',
    },
  },
  {
    collection: 'resources',
    timestamps: true,
    autoIndex: false,
    toJSON: {
      transform(_doc, ret) {
        return redactInternalStorageKeys(ret)
      },
    },
    toObject: {
      transform(_doc, ret) {
        return redactInternalStorageKeys(ret)
      },
    },
  },
)

resourceSchema.pre('validate', function prepareDerivedResourceFields() {
  if (this.isNew && !this.slug && this.title) {
    this.slug = generateResourceSlug(this.title)
  }

  if (
    this.academicYear &&
    (!this.academicYearBucket ||
      (this.isModified('academicYear') && !this.isModified('academicYearBucket')))
  ) {
    const derivedBucket = deriveAcademicYearBucket(this.academicYear)
    if (derivedBucket) {
      this.academicYearBucket = derivedBucket
    }
  }

  if (
    this.isNew &&
    this.format === 'physical' &&
    this.availableImmediately === false &&
    !this.isModified('availabilityStatus')
  ) {
    this.availabilityStatus = 'unavailable'
  }
})

resourceSchema.index(
  { slug: 1 },
  { unique: true, name: 'resources_slug_unique' },
)
resourceSchema.index(
  { ownerId: 1, createdAt: -1 },
  { name: 'resources_owner_created' },
)
resourceSchema.index(
  {
    moderationStatus: 1,
    format: 1,
    department: 1,
    subject: 1,
    academicYearBucket: 1,
    createdAt: -1,
  },
  { name: 'resources_discover_filter' },
)
resourceSchema.index(
  { 'documentFile.sha256': 1 },
  { sparse: true, name: 'resources_document_sha256' },
)

const Resource =
  mongoose.models.Resource || mongoose.model('Resource', resourceSchema)

export default Resource
