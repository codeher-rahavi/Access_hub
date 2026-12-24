import mongoose from 'mongoose'

export const BORROW_STATUSES = [
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'active',
  'return_requested',
  'returned',
]

export const BORROW_HOLD_STATUSES = ['approved', 'active', 'return_requested']

export const BORROW_OPEN_STATUSES = [
  'pending',
  'approved',
  'active',
  'return_requested',
]

export const BORROW_TERMINAL_STATUSES = ['rejected', 'cancelled', 'returned']

export const BORROW_DURATIONS = [7, 14, 21]

export const RETURN_CONDITIONS = ['Excellent', 'Good', 'Damaged', 'Lost']

export const RETURN_PUNCTUALITY_OPTIONS = [
  'On-time',
  'Late with approved extension',
  'Late without approved extension',
]

export const BORROW_REQUEST_INDEX_SPECS = [
  {
    name: 'borrow_requests_one_active_hold',
    keys: { resourceId: 1 },
    options: {
      unique: true,
      name: 'borrow_requests_one_active_hold',
      partialFilterExpression: {
        status: { $in: [...BORROW_HOLD_STATUSES] },
      },
    },
  },
  {
    name: 'borrow_requests_one_open_per_borrower',
    keys: { resourceId: 1, borrowerId: 1 },
    options: {
      unique: true,
      name: 'borrow_requests_one_open_per_borrower',
      partialFilterExpression: {
        status: { $in: [...BORROW_OPEN_STATUSES] },
      },
    },
  },
  {
    name: 'borrow_requests_borrower_loans',
    keys: { borrowerId: 1, status: 1, dueDate: 1, createdAt: -1 },
    options: {
      name: 'borrow_requests_borrower_loans',
    },
  },
  {
    name: 'borrow_requests_owner_incoming',
    keys: { ownerId: 1, status: 1, createdAt: -1 },
    options: {
      name: 'borrow_requests_owner_incoming',
    },
  },
  {
    name: 'borrow_requests_resource_status',
    keys: { resourceId: 1, status: 1, createdAt: -1 },
    options: {
      name: 'borrow_requests_resource_status',
    },
  },
  {
    name: 'borrow_requests_due_tracking',
    keys: { status: 1, dueDate: 1 },
    options: {
      name: 'borrow_requests_due_tracking',
      partialFilterExpression: {
        status: { $in: ['active', 'return_requested'] },
      },
    },
  },
]

function validateBorrowDuration(value) {
  return Number.isInteger(value) && BORROW_DURATIONS.includes(value)
}

const handoverSchema = new mongoose.Schema(
  {
    ownerConfirmedAt: {
      type: Date,
      default: null,
    },
    borrowerConfirmedAt: {
      type: Date,
      default: null,
    },
    pickupLocationNote: {
      type: String,
      trim: true,
      maxlength: [200, 'Pickup location note must be 200 characters or fewer.'],
      default: '',
    },
  },
  { _id: false },
)

const returnInfoSchema = new mongoose.Schema(
  {
    initiatedAt: {
      type: Date,
      default: null,
    },
    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    borrowerNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Borrower return note must be 500 characters or fewer.'],
      default: '',
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    condition: {
      type: String,
      trim: true,
      default: undefined,
      enum: {
        values: RETURN_CONDITIONS,
        message: `Return condition must be one of: ${RETURN_CONDITIONS.join(', ')}.`,
      },
    },
    punctuality: {
      type: String,
      trim: true,
      default: undefined,
      enum: {
        values: RETURN_PUNCTUALITY_OPTIONS,
        message: `Return punctuality must be one of: ${RETURN_PUNCTUALITY_OPTIONS.join(', ')}.`,
      },
    },
    ownerNote: {
      type: String,
      trim: true,
      maxlength: [500, 'Owner return note must be 500 characters or fewer.'],
      default: '',
    },
  },
  { _id: false },
)

const cancellationSchema = new mongoose.Schema(
  {
    cancelledAt: {
      type: Date,
      default: null,
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: [500, 'Cancellation reason must be 500 characters or fewer.'],
      default: '',
    },
  },
  { _id: false },
)

const statusHistoryEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: [true, 'Status history entry requires a valid status.'],
      enum: {
        values: BORROW_STATUSES,
        message: `Status history entry must be one of: ${BORROW_STATUSES.join(', ')}.`,
      },
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Status history entry requires changedBy user reference.'],
    },
    changedAt: {
      type: Date,
      required: [true, 'Status history entry requires changedAt timestamp.'],
      default: Date.now,
    },
    note: {
      type: String,
      trim: true,
      maxlength: [500, 'Status history note must be 500 characters or fewer.'],
      default: '',
    },
  },
  { _id: false },
)

const borrowRequestSchema = new mongoose.Schema(
  {
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Resource',
      required: [true, 'Resource reference is required.'],
      immutable: true,
    },
    borrowerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Borrower reference is required.'],
      immutable: true,
      validate: {
        validator(value) {
          if (!value || !this.ownerId) return true
          return String(value) !== String(this.ownerId)
        },
        message: 'Borrower and resource owner must be different users.',
      },
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Resource owner snapshot is required.'],
      immutable: true,
      validate: {
        validator(value) {
          if (!value || !this.borrowerId) return true
          return String(value) !== String(this.borrowerId)
        },
        message: 'Resource owner and borrower must be different users.',
      },
    },
    status: {
      type: String,
      required: [true, 'Borrow request status is required.'],
      enum: {
        values: BORROW_STATUSES,
        message: `Borrow status must be one of: ${BORROW_STATUSES.join(', ')}.`,
      },
      default: 'pending',
    },
    requestedDurationDays: {
      type: Number,
      required: [true, 'Requested borrowing duration is required.'],
      immutable: true,
      validate: {
        validator: validateBorrowDuration,
        message: 'Requested borrowing duration must be 7, 14, or 21 days.',
      },
    },
    proposedReturnDate: {
      type: Date,
      default: null,
      immutable: true,
    },
    borrowerMessage: {
      type: String,
      trim: true,
      maxlength: [1000, 'Borrower message must be 1000 characters or fewer.'],
      default: '',
    },
    decisionBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    decisionAt: {
      type: Date,
      default: null,
    },
    decisionReason: {
      type: String,
      trim: true,
      maxlength: [500, 'Decision reason must be 500 characters or fewer.'],
      default: '',
    },
    approvedDurationDays: {
      type: Number,
      default: undefined,
      validate: {
        validator(value) {
          if (value === undefined || value === null) return true
          return validateBorrowDuration(value)
        },
        message: 'Approved borrowing duration must be 7, 14, or 21 days.',
      },
    },
    handover: {
      type: handoverSchema,
      default: () => ({}),
    },
    borrowedAt: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    returnInfo: {
      type: returnInfoSchema,
      default: () => ({}),
    },
    actualReturnedAt: {
      type: Date,
      default: null,
    },
    wasOverdue: {
      type: Boolean,
      default: false,
    },
    cancellation: {
      type: cancellationSchema,
      default: () => ({}),
    },
    statusHistory: {
      type: [statusHistoryEntrySchema],
      default: () => [],
      validate: {
        validator(entries) {
          return Array.isArray(entries) && entries.length >= 1
        },
        message: 'Status history must contain at least one lifecycle entry.',
      },
    },
  },
  {
    collection: 'borrow_requests',
    timestamps: true,
    autoIndex: false,
  },
)

borrowRequestSchema.pre('validate', function seedInitialStatusHistory() {
  if (
    this.isNew &&
    Array.isArray(this.statusHistory) &&
    this.statusHistory.length === 0 &&
    this.borrowerId &&
    mongoose.isValidObjectId(this.borrowerId)
  ) {
    this.statusHistory.push({
      status: this.status || 'pending',
      changedBy: this.borrowerId,
      changedAt: new Date(),
      note: 'Borrow request created.',
    })
  }
})

for (const indexSpec of BORROW_REQUEST_INDEX_SPECS) {
  borrowRequestSchema.index(indexSpec.keys, indexSpec.options)
}

const BorrowRequest =
  mongoose.models.BorrowRequest ||
  mongoose.model('BorrowRequest', borrowRequestSchema)

export default BorrowRequest
