import mongoose from 'mongoose'
import BorrowRequest, {
  BORROW_DURATIONS,
  BORROW_HOLD_STATUSES,
} from '../models/BorrowRequest.js'
import { validateBorrowRequestId } from '../validators/borrowRequestValidator.js'
import { HttpValidationError } from '../validators/resourceValidator.js'
import { canUserAccessPublishedResource } from './resourceService.js'

export const MS_PER_DAY = 24 * 60 * 60 * 1000
export const OVERDUE_ELIGIBLE_STATUSES = ['active', 'return_requested']
export const COMPETING_REJECTION_REASON =
  'Another borrow request was approved for this resource.'

function extractRefId(ref) {
  if (!ref) return null
  return String(ref._id || ref)
}

export function mapBorrowPersistenceError(error) {
  if (!error) return error
  if (error instanceof HttpValidationError) return error

  if (error.code === 11000) {
    const rawMsg = String(error.message || '')
    const keys = error.keyPattern ? Object.keys(error.keyPattern) : []

    if (
      rawMsg.includes('borrow_requests_one_open_per_borrower') ||
      (keys.includes('resourceId') && keys.includes('borrowerId'))
    ) {
      return new HttpValidationError(
        'You already have an open borrow request for this resource.',
        {
          statusCode: 409,
          code: 'DUPLICATE_BORROW_REQUEST',
        },
      )
    }

    if (
      rawMsg.includes('borrow_requests_one_active_hold') ||
      keys.includes('resourceId')
    ) {
      return new HttpValidationError(
        'This physical resource already has an active borrowing hold.',
        {
          statusCode: 409,
          code: 'RESOURCE_ALREADY_HELD',
        },
      )
    }

    return new HttpValidationError('Conflicting borrowing record exists.', {
      statusCode: 409,
      code: 'BORROW_CONFLICT',
    })
  }

  if (error.name === 'ValidationError') {
    const fieldErrors = {}
    for (const [path, detail] of Object.entries(error.errors || {})) {
      fieldErrors[path] = detail?.message || 'Invalid value.'
    }
    return new HttpValidationError('Borrow request validation failed.', {
      statusCode: 400,
      code: 'BORROW_VALIDATION_ERROR',
      errors: fieldErrors,
    })
  }

  if (error.name === 'CastError') {
    return new HttpValidationError('Invalid identifier or field value.', {
      statusCode: 400,
      code: 'INVALID_IDENTIFIER',
      errors: error.path ? { [error.path]: 'Invalid identifier.' } : {},
    })
  }

  return error
}

export async function runBorrowTransaction(
  operation,
  { connection = mongoose.connection, session: existingSession = null } = {},
) {
  if (typeof operation !== 'function') {
    throw new Error('runBorrowTransaction requires an async callback.')
  }

  // Prevent nested transactions: reuse caller's active transactional session cleanly.
  if (existingSession) {
    if (
      typeof existingSession.inTransaction === 'function' &&
      existingSession.inTransaction()
    ) {
      return operation(existingSession)
    }
    try {
      let txResult
      await existingSession.withTransaction(async () => {
        txResult = await operation(existingSession)
      })
      return txResult
    } catch (error) {
      throw mapBorrowPersistenceError(error)
    }
  }

  if (!connection || connection.readyState !== 1) {
    throw new Error(
      'Database connection is not ready to start a borrowing transaction.',
    )
  }

  const session = await connection.startSession()
  try {
    let txResult
    await session.withTransaction(async () => {
      txResult = await operation(session)
    })
    return txResult
  } catch (error) {
    if (
      error?.code === 20 ||
      String(error?.message || '').includes('Transaction numbers are only allowed')
    ) {
      throw new Error(
        `MongoDB transactions are required for borrowing operations: ${error.message}`,
      )
    }
    throw mapBorrowPersistenceError(error)
  } finally {
    await session.endSession()
  }
}

export function calculateOverdue(borrowDoc, now = new Date()) {
  const nowDate = now instanceof Date ? now : new Date(now)
  if (Number.isNaN(nowDate.getTime())) {
    throw new Error('Invalid reference timestamp passed to calculateOverdue.')
  }

  if (
    !borrowDoc ||
    !OVERDUE_ELIGIBLE_STATUSES.includes(borrowDoc.status) ||
    !borrowDoc.dueDate
  ) {
    return {
      isOverdue: false,
      daysOverdue: 0,
    }
  }

  const dueDate =
    borrowDoc.dueDate instanceof Date
      ? borrowDoc.dueDate
      : new Date(borrowDoc.dueDate)
  const dueMs = dueDate.getTime()
  const nowMs = nowDate.getTime()

  if (Number.isNaN(dueMs) || nowMs <= dueMs) {
    return {
      isOverdue: false,
      daysOverdue: 0,
    }
  }

  const daysOverdue = Math.max(1, Math.ceil((nowMs - dueMs) / MS_PER_DAY))
  return {
    isOverdue: true,
    daysOverdue,
  }
}

export function deriveBorrowStatus(borrowDoc, now = new Date()) {
  const { isOverdue, daysOverdue } = calculateOverdue(borrowDoc, now)
  const status = borrowDoc?.status || null

  const ownerConfirmed = Boolean(borrowDoc?.handover?.ownerConfirmedAt)
  const borrowerConfirmed = Boolean(borrowDoc?.handover?.borrowerConfirmedAt)

  let displayStatus = status
  if (isOverdue) {
    displayStatus = 'overdue'
  } else if (status === 'approved' && ownerConfirmed !== borrowerConfirmed) {
    displayStatus = 'handover_pending'
  }

  return {
    status,
    displayStatus,
    isOverdue,
    daysOverdue,
  }
}

export function formatParticipantSummary(userOrRef) {
  if (!userOrRef) return null
  const id = extractRefId(userOrRef)
  if (typeof userOrRef === 'object' && userOrRef.fullName) {
    return {
      id,
      _id: id,
      fullName: userOrRef.fullName,
      department: userOrRef.department || '',
      academicYear: userOrRef.academicYear || '',
    }
  }
  return {
    id,
    _id: id,
  }
}

export function formatResourceSummary(resourceOrRef) {
  if (!resourceOrRef) return null
  const id = extractRefId(resourceOrRef)

  if (typeof resourceOrRef === 'object' && resourceOrRef.title) {
    const hasCover = Boolean(resourceOrRef.coverImage?.originalName || resourceOrRef.coverImage?.mimeType)
    return {
      id,
      _id: id,
      slug: resourceOrRef.slug || '',
      title: resourceOrRef.title,
      format: resourceOrRef.format || 'physical',
      resourceType: resourceOrRef.resourceType || '',
      department: resourceOrRef.department || '',
      subject: resourceOrRef.subject || '',
      courseCode: resourceOrRef.courseCode || '',
      academicYear: resourceOrRef.academicYear || '',
      condition: resourceOrRef.condition ?? null,
      lendingDurationDays: resourceOrRef.lendingDurationDays ?? null,
      availabilityStatus: resourceOrRef.availabilityStatus || null,
      moderationStatus: resourceOrRef.moderationStatus || null,
      coverImage: hasCover
        ? {
            originalName: resourceOrRef.coverImage.originalName,
            mimeType: resourceOrRef.coverImage.mimeType,
            sizeBytes: resourceOrRef.coverImage.sizeBytes,
            url: `/api/resources/${id}/cover`,
          }
        : null,
    }
  }

  return {
    id,
    _id: id,
  }
}

export function resolveViewerRole(borrowDoc, viewer) {
  if (!borrowDoc || !viewer?._id) return null
  const viewerId = String(viewer._id)
  if (extractRefId(borrowDoc.borrowerId) === viewerId) return 'borrower'
  if (extractRefId(borrowDoc.ownerId) === viewerId) return 'owner'
  return null
}

export function formatBorrowRequest(
  borrowDoc,
  { viewer = null, now = new Date() } = {},
) {
  if (!borrowDoc) return null

  const plain =
    typeof borrowDoc.toObject === 'function'
      ? borrowDoc.toObject({ virtuals: false })
      : { ...borrowDoc }

  const id = String(plain._id)
  const { displayStatus, isOverdue, daysOverdue } = deriveBorrowStatus(
    plain,
    now,
  )
  const viewerRole = resolveViewerRole(plain, viewer)

  return {
    id,
    _id: id,
    resourceId: extractRefId(plain.resourceId),
    borrowerId: extractRefId(plain.borrowerId),
    ownerId: extractRefId(plain.ownerId),
    resource: formatResourceSummary(plain.resourceId),
    borrower: formatParticipantSummary(plain.borrowerId),
    owner: formatParticipantSummary(plain.ownerId),
    viewerRole,
    status: plain.status,
    displayStatus,
    isOverdue,
    daysOverdue,
    requestedDurationDays: plain.requestedDurationDays,
    proposedReturnDate: plain.proposedReturnDate ?? null,
    borrowerMessage: plain.borrowerMessage || '',
    decisionBy: extractRefId(plain.decisionBy),
    decisionAt: plain.decisionAt ?? null,
    decisionReason: plain.decisionReason || '',
    approvedDurationDays: plain.approvedDurationDays ?? null,
    handover: {
      ownerConfirmedAt: plain.handover?.ownerConfirmedAt ?? null,
      borrowerConfirmedAt: plain.handover?.borrowerConfirmedAt ?? null,
      pickupLocationNote: plain.handover?.pickupLocationNote || '',
    },
    borrowedAt: plain.borrowedAt ?? null,
    dueDate: plain.dueDate ?? null,
    returnInfo: {
      initiatedAt: plain.returnInfo?.initiatedAt ?? null,
      initiatedBy: extractRefId(plain.returnInfo?.initiatedBy),
      borrowerNote: plain.returnInfo?.borrowerNote || '',
      confirmedAt: plain.returnInfo?.confirmedAt ?? null,
      confirmedBy: extractRefId(plain.returnInfo?.confirmedBy),
      condition: plain.returnInfo?.condition ?? null,
      punctuality: plain.returnInfo?.punctuality ?? null,
      ownerNote: plain.returnInfo?.ownerNote || '',
    },
    actualReturnedAt: plain.actualReturnedAt ?? null,
    wasOverdue: Boolean(plain.wasOverdue),
    cancellation: {
      cancelledAt: plain.cancellation?.cancelledAt ?? null,
      cancelledBy: extractRefId(plain.cancellation?.cancelledBy),
      reason: plain.cancellation?.reason || '',
    },
    statusHistory: Array.isArray(plain.statusHistory)
      ? plain.statusHistory.map((entry) => ({
          status: entry.status,
          changedBy: extractRefId(entry.changedBy),
          changedAt: entry.changedAt,
          note: entry.note || '',
        }))
      : [],
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  }
}

export function assertStudentBorrowerEligibility(
  user,
  { action = 'create' } = {},
) {
  if (!user || !user._id) {
    throw new HttpValidationError('Authentication required.', {
      statusCode: 401,
      code: 'AUTH_REQUIRED',
    })
  }
  if (!user.isVerified) {
    throw new HttpValidationError(
      'Please verify your institutional email before continuing.',
      { statusCode: 403, code: 'EMAIL_NOT_VERIFIED' },
    )
  }
  if (user.standing === 'Suspended') {
    throw new HttpValidationError('Your account has been suspended.', {
      statusCode: 403,
      code: 'ACCOUNT_SUSPENDED',
    })
  }
  if (user.role !== 'student') {
    throw new HttpValidationError(
      'Only student accounts can participate in resource borrowing.',
      { statusCode: 403, code: 'FORBIDDEN_ROLE' },
    )
  }
  if (action === 'create' && user.standing === 'Restricted') {
    throw new HttpValidationError(
      'Restricted accounts cannot create new borrowing requests, though existing borrowing obligations may still be completed.',
      { statusCode: 403, code: 'ACCOUNT_RESTRICTED' },
    )
  }
}

export function assertOwnerEligibility(user, { action = 'approve' } = {}) {
  if (!user || !user._id) {
    throw new HttpValidationError('Authentication required.', {
      statusCode: 401,
      code: 'AUTH_REQUIRED',
    })
  }
  if (!user.isVerified) {
    throw new HttpValidationError(
      'Please verify your institutional email before continuing.',
      { statusCode: 403, code: 'EMAIL_NOT_VERIFIED' },
    )
  }
  if (user.standing === 'Suspended') {
    throw new HttpValidationError('Your account has been suspended.', {
      statusCode: 403,
      code: 'ACCOUNT_SUSPENDED',
    })
  }
  if (user.role !== 'student') {
    throw new HttpValidationError(
      'Only student accounts can manage resource lending.',
      { statusCode: 403, code: 'FORBIDDEN_ROLE' },
    )
  }
  if (action === 'approve' && user.standing === 'Restricted') {
    throw new HttpValidationError(
      'Restricted accounts cannot approve new borrowing requests.',
      { statusCode: 403, code: 'ACCOUNT_RESTRICTED' },
    )
  }
}

export function assertBorrowParticipant(
  borrowDoc,
  user,
  { requiredRole = 'any' } = {},
) {
  if (!borrowDoc) {
    throw new HttpValidationError('Borrow request not found.', {
      statusCode: 404,
      code: 'BORROW_REQUEST_NOT_FOUND',
    })
  }

  const viewerRole = resolveViewerRole(borrowDoc, user)
  if (!viewerRole) {
    throw new HttpValidationError(
      'You do not have permission to access this borrowing request.',
      { statusCode: 403, code: 'BORROW_ACCESS_DENIED' },
    )
  }

  if (requiredRole === 'owner' && viewerRole !== 'owner') {
    throw new HttpValidationError(
      'Only the resource owner can perform this action.',
      { statusCode: 403, code: 'NOT_RESOURCE_OWNER' },
    )
  }

  if (requiredRole === 'borrower' && viewerRole !== 'borrower') {
    throw new HttpValidationError(
      'Only the borrower can perform this action.',
      { statusCode: 403, code: 'NOT_BORROW_BORROWER' },
    )
  }

  return viewerRole
}

export function assertResourceBorrowable(resource, borrowerUser) {
  if (!resource || resource.moderationStatus !== 'published') {
    throw new HttpValidationError('Resource not found.', {
      statusCode: 404,
      code: 'RESOURCE_NOT_FOUND',
    })
  }

  if (resource.format !== 'physical') {
    throw new HttpValidationError(
      'Digital resources cannot enter the physical borrowing workflow.',
      {
        statusCode: 400,
        code: 'DIGITAL_NOT_BORROWABLE',
        errors: {
          resourceId: 'Only physical resources can be borrowed.',
        },
      },
    )
  }

  const visibilityCheck = canUserAccessPublishedResource(resource, borrowerUser)
  if (!visibilityCheck.allowed) {
    throw new HttpValidationError(
      'You do not have permission to access this resource.',
      { statusCode: 403, code: 'RESOURCE_ACCESS_DENIED' },
    )
  }

  const resourceOwnerId = extractRefId(resource.ownerId)
  if (resourceOwnerId === String(borrowerUser._id)) {
    throw new HttpValidationError('You cannot borrow your own resource.', {
      statusCode: 400,
      code: 'SELF_BORROW_FORBIDDEN',
      errors: { resourceId: 'Self-borrowing is not permitted.' },
    })
  }

  if (resource.availabilityStatus !== 'available') {
    throw new HttpValidationError(
      'This physical resource is not currently available for borrowing.',
      {
        statusCode: 409,
        code: 'RESOURCE_NOT_AVAILABLE',
      },
    )
  }
}

export function validateBorrowDurationDecision({
  requestedDurationDays,
  approvedDurationDays = null,
  resourceLendingDurationDays,
}) {
  if (!BORROW_DURATIONS.includes(requestedDurationDays)) {
    throw new HttpValidationError(
      'Requested borrowing duration must be 7, 14, or 21 days.',
      {
        statusCode: 400,
        code: 'INVALID_REQUESTED_DURATION',
        errors: {
          requestedDurationDays: 'Requested duration must be 7, 14, or 21 days.',
        },
      },
    )
  }

  if (!BORROW_DURATIONS.includes(resourceLendingDurationDays)) {
    throw new HttpValidationError(
      'Resource has an invalid lending duration configuration.',
      { statusCode: 400, code: 'INVALID_RESOURCE_DURATION' },
    )
  }

  if (requestedDurationDays > resourceLendingDurationDays) {
    throw new HttpValidationError(
      `Requested duration (${requestedDurationDays} days) cannot exceed the owner's maximum of ${resourceLendingDurationDays} days.`,
      {
        statusCode: 400,
        code: 'DURATION_EXCEEDS_MAX',
        errors: {
          requestedDurationDays: `Maximum allowed duration for this resource is ${resourceLendingDurationDays} days.`,
        },
      },
    )
  }

  const effectiveApproved =
    approvedDurationDays === null || approvedDurationDays === undefined
      ? requestedDurationDays
      : approvedDurationDays

  if (!Number.isInteger(effectiveApproved) || !BORROW_DURATIONS.includes(effectiveApproved)) {
    throw new HttpValidationError(
      'Approved borrowing duration must be 7, 14, or 21 days.',
      {
        statusCode: 400,
        code: 'INVALID_APPROVED_DURATION',
        errors: {
          approvedDurationDays: 'Approved duration must be 7, 14, or 21 days.',
        },
      },
    )
  }

  if (effectiveApproved > requestedDurationDays) {
    throw new HttpValidationError(
      'Approved duration cannot exceed the borrower’s requested duration.',
      {
        statusCode: 400,
        code: 'APPROVED_EXCEEDS_REQUESTED',
        errors: {
          approvedDurationDays: `Approved duration cannot exceed requested ${requestedDurationDays} days.`,
        },
      },
    )
  }

  if (effectiveApproved > resourceLendingDurationDays) {
    throw new HttpValidationError(
      'Approved duration cannot exceed the resource owner’s maximum lending duration.',
      {
        statusCode: 400,
        code: 'APPROVED_EXCEEDS_RESOURCE_MAX',
        errors: {
          approvedDurationDays: `Maximum allowed duration for this resource is ${resourceLendingDurationDays} days.`,
        },
      },
    )
  }

  return {
    requestedDurationDays,
    approvedDurationDays: effectiveApproved,
  }
}

export async function hasOpenBorrowHold(resourceId, { session = null } = {}) {
  const validResourceId = validateBorrowRequestId(resourceId, 'resourceId')
  const query = BorrowRequest.exists({
    resourceId: new mongoose.Types.ObjectId(validResourceId),
    status: { $in: BORROW_HOLD_STATUSES },
  })
  if (session) {
    query.session(session)
  }
  const existing = await query
  return Boolean(existing)
}
