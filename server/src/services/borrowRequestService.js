import mongoose from 'mongoose'
import BorrowRequest, {
  BORROW_DURATIONS,
  BORROW_HOLD_STATUSES,
  BORROW_OPEN_STATUSES,
  BORROW_STATUSES,
  BORROW_TERMINAL_STATUSES,
} from '../models/BorrowRequest.js'
import Resource from '../models/Resource.js'
import User from '../models/User.js'
import {
  validateApprovePayload,
  validateBorrowRequestId,
  validateCancelPayload,
  validateConfirmReturnPayload,
  validateCreateBorrowRequestBody,
  validateHandoverConfirmPayload,
  validateIncomingRequestsQuery,
  validateMyBorrowsQuery,
  validateRejectPayload,
  validateReturnRequestPayload,
} from '../validators/borrowRequestValidator.js'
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

  if (
    error.code === 112 ||
    (Array.isArray(error.errorLabels) &&
      error.errorLabels.includes('TransientTransactionError'))
  ) {
    return new HttpValidationError(
      'A concurrent borrowing update conflicted with this action. Please try again.',
      {
        statusCode: 409,
        code: 'BORROW_CONFLICT',
      },
    )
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

const POPULATE_RESOURCE_FIELDS =
  'slug title format resourceType department subject courseCode academicYear condition lendingDurationDays availabilityStatus moderationStatus coverImage'
const POPULATE_USER_FIELDS = 'fullName department academicYear'

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

async function populateBorrowDocument(borrowDoc, session = null) {
  if (!borrowDoc || typeof borrowDoc.populate !== 'function') {
    return borrowDoc
  }
  await borrowDoc.populate([
    { path: 'resourceId', select: POPULATE_RESOURCE_FIELDS },
    { path: 'borrowerId', select: POPULATE_USER_FIELDS },
    { path: 'ownerId', select: POPULATE_USER_FIELDS },
  ])
  void session
  return borrowDoc
}

async function buildListQueryComponents({ baseMatch, filters, now }) {
  const andClauses = [baseMatch]

  if (filters.resourceId) {
    andClauses.push({
      resourceId: new mongoose.Types.ObjectId(filters.resourceId),
    })
  }

  if (filters.status && filters.status !== 'all') {
    if (filters.status === 'overdue') {
      andClauses.push({
        status: { $in: OVERDUE_ELIGIBLE_STATUSES },
        dueDate: { $lt: now },
      })
    } else if (filters.status === 'completed') {
      andClauses.push({
        status: { $in: BORROW_TERMINAL_STATUSES },
      })
    } else if (BORROW_STATUSES.includes(filters.status)) {
      andClauses.push({ status: filters.status })
    }
  }

  if (filters.search) {
    const searchRegex = new RegExp(escapeRegex(filters.search), 'i')
    const [matchedResourceIds, matchedUserIds] = await Promise.all([
      Resource.find({
        $or: [
          { title: searchRegex },
          { courseCode: searchRegex },
          { subject: searchRegex },
          { authorName: searchRegex },
        ],
      }).distinct('_id'),
      User.find({ fullName: searchRegex }).distinct('_id'),
    ])

    andClauses.push({
      $or: [
        { resourceId: { $in: matchedResourceIds } },
        { borrowerId: { $in: matchedUserIds } },
        { ownerId: { $in: matchedUserIds } },
        { borrowerMessage: searchRegex },
      ],
    })
  }

  const mongoFilter = andClauses.length === 1 ? andClauses[0] : { $and: andClauses }

  let sortSpec = { createdAt: -1, _id: -1 }
  if (filters.sort === 'oldest') {
    sortSpec = { createdAt: 1, _id: 1 }
  } else if (filters.sort === 'due_asc') {
    sortSpec = { dueDate: 1, createdAt: -1, _id: 1 }
  } else if (filters.sort === 'due_desc') {
    sortSpec = { dueDate: -1, createdAt: -1, _id: -1 }
  }

  return { mongoFilter, sortSpec }
}

async function computeScopeSummary(baseMatch, now) {
  const [agg] = await BorrowRequest.aggregate([
    { $match: baseMatch },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        pending: {
          $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] },
        },
        approved: {
          $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] },
        },
        active: {
          $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] },
        },
        returnRequested: {
          $sum: { $cond: [{ $eq: ['$status', 'return_requested'] }, 1, 0] },
        },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $in: ['$status', OVERDUE_ELIGIBLE_STATUSES] },
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', now] },
                ],
              },
              1,
              0,
            ],
          },
        },
        returned: {
          $sum: { $cond: [{ $eq: ['$status', 'returned'] }, 1, 0] },
        },
        rejected: {
          $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] },
        },
        cancelled: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] },
        },
      },
    },
  ])

  const counts = agg || {
    total: 0,
    pending: 0,
    approved: 0,
    active: 0,
    returnRequested: 0,
    overdue: 0,
    returned: 0,
    rejected: 0,
    cancelled: 0,
  }

  return {
    total: counts.total,
    pending: counts.pending,
    approved: counts.approved,
    active: counts.active,
    returnRequested: counts.returnRequested,
    overdue: counts.overdue,
    returned: counts.returned,
    rejected: counts.rejected,
    cancelled: counts.cancelled,
    completed: counts.returned + counts.rejected + counts.cancelled,
  }
}

export async function createBorrowRequest({ user, body }) {
  assertStudentBorrowerEligibility(user, { action: 'create' })
  const validated = validateCreateBorrowRequestBody(body)

  const resource = await Resource.findById(validated.resourceId).populate(
    'ownerId',
    POPULATE_USER_FIELDS,
  )
  assertResourceBorrowable(resource, user)

  validateBorrowDurationDecision({
    requestedDurationDays: validated.requestedDurationDays,
    resourceLendingDurationDays: resource.lendingDurationDays,
  })

  const existingOpen = await BorrowRequest.exists({
    resourceId: resource._id,
    borrowerId: user._id,
    status: { $in: BORROW_OPEN_STATUSES },
  })
  if (existingOpen) {
    throw new HttpValidationError(
      'You already have an open borrow request for this resource.',
      { statusCode: 409, code: 'DUPLICATE_BORROW_REQUEST' },
    )
  }

  const now = new Date()
  let created
  try {
    created = await BorrowRequest.create({
      resourceId: resource._id,
      borrowerId: user._id,
      ownerId: resource.ownerId._id || resource.ownerId,
      status: 'pending',
      requestedDurationDays: validated.requestedDurationDays,
      proposedReturnDate: validated.proposedReturnDate,
      borrowerMessage: validated.borrowerMessage,
      statusHistory: [
        {
          status: 'pending',
          changedBy: user._id,
          changedAt: now,
          note: 'Borrow request submitted.',
        },
      ],
    })
  } catch (error) {
    throw mapBorrowPersistenceError(error)
  }

  await populateBorrowDocument(created)
  return formatBorrowRequest(created, { viewer: user, now })
}

export async function listMyBorrowRequests({ user, query }) {
  assertStudentBorrowerEligibility(user, { action: 'complete_existing' })
  const filters = validateMyBorrowsQuery(query)
  const now = new Date()
  const baseMatch = { borrowerId: user._id }

  const { mongoFilter, sortSpec } = await buildListQueryComponents({
    baseMatch,
    filters,
    now,
  })

  const skip = (filters.page - 1) * filters.limit
  const [totalItems, docs, summary] = await Promise.all([
    BorrowRequest.countDocuments(mongoFilter),
    BorrowRequest.find(mongoFilter)
      .sort(sortSpec)
      .skip(skip)
      .limit(filters.limit)
      .populate('resourceId', POPULATE_RESOURCE_FIELDS)
      .populate('borrowerId', POPULATE_USER_FIELDS)
      .populate('ownerId', POPULATE_USER_FIELDS),
    computeScopeSummary(baseMatch, now),
  ])

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / filters.limit)

  return {
    borrowRequests: docs.map((doc) =>
      formatBorrowRequest(doc, { viewer: user, now }),
    ),
    summary,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPrevPage: filters.page > 1 && totalPages > 0,
    },
  }
}

export async function listIncomingBorrowRequests({ user, query }) {
  assertOwnerEligibility(user, { action: 'reject' })
  const filters = validateIncomingRequestsQuery(query)
  const now = new Date()
  const baseMatch = { ownerId: user._id }

  const { mongoFilter, sortSpec } = await buildListQueryComponents({
    baseMatch,
    filters,
    now,
  })

  const skip = (filters.page - 1) * filters.limit
  const [totalItems, docs, summary] = await Promise.all([
    BorrowRequest.countDocuments(mongoFilter),
    BorrowRequest.find(mongoFilter)
      .sort(sortSpec)
      .skip(skip)
      .limit(filters.limit)
      .populate('resourceId', POPULATE_RESOURCE_FIELDS)
      .populate('borrowerId', POPULATE_USER_FIELDS)
      .populate('ownerId', POPULATE_USER_FIELDS),
    computeScopeSummary(baseMatch, now),
  ])

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / filters.limit)

  return {
    borrowRequests: docs.map((doc) =>
      formatBorrowRequest(doc, { viewer: user, now }),
    ),
    summary,
    pagination: {
      page: filters.page,
      limit: filters.limit,
      totalItems,
      totalPages,
      hasNextPage: filters.page < totalPages,
      hasPrevPage: filters.page > 1 && totalPages > 0,
    },
  }
}

export async function getBorrowRequestDetail({ user, borrowRequestId }) {
  assertStudentBorrowerEligibility(user, { action: 'complete_existing' })
  const validId = validateBorrowRequestId(borrowRequestId)

  const borrowDoc = await BorrowRequest.findById(validId)
    .populate('resourceId', POPULATE_RESOURCE_FIELDS)
    .populate('borrowerId', POPULATE_USER_FIELDS)
    .populate('ownerId', POPULATE_USER_FIELDS)

  const viewerRole = assertBorrowParticipant(borrowDoc, user, {
    requiredRole: 'any',
  })

  return {
    borrowRequest: formatBorrowRequest(borrowDoc, { viewer: user }),
    viewerRole,
  }
}

export async function approveBorrowRequest({
  user,
  borrowRequestId,
  body,
  afterReserveHook = null,
}) {
  assertOwnerEligibility(user, { action: 'approve' })
  const validId = validateBorrowRequestId(borrowRequestId)
  const payload = validateApprovePayload(body)

  const approvedDoc = await runBorrowTransaction(async (session) => {
    const target = await BorrowRequest.findById(validId).session(session)
    assertBorrowParticipant(target, user, { requiredRole: 'owner' })

    if (target.status !== 'pending') {
      throw new HttpValidationError(
        'Only pending borrow requests can be approved.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    if (String(target.borrowerId) === String(target.ownerId)) {
      throw new HttpValidationError('You cannot approve a self-borrow request.', {
        statusCode: 400,
        code: 'SELF_BORROW_FORBIDDEN',
      })
    }

    const resource = await Resource.findById(target.resourceId).session(session)
    if (!resource) {
      throw new HttpValidationError('Resource not found.', {
        statusCode: 404,
        code: 'RESOURCE_NOT_FOUND',
      })
    }
    if (resource.format !== 'physical') {
      throw new HttpValidationError(
        'Digital resources cannot be reserved via borrowing.',
        { statusCode: 400, code: 'DIGITAL_NOT_BORROWABLE' },
      )
    }
    if (resource.moderationStatus !== 'published') {
      throw new HttpValidationError(
        'Resource must remain published before approving borrow requests.',
        { statusCode: 409, code: 'RESOURCE_UNPUBLISHED' },
      )
    }

    const { approvedDurationDays } = validateBorrowDurationDecision({
      requestedDurationDays: target.requestedDurationDays,
      approvedDurationDays: payload.approvedDurationDays,
      resourceLendingDurationDays: resource.lendingDurationDays,
    })

    if (resource.availabilityStatus !== 'available') {
      throw new HttpValidationError(
        'This physical resource is no longer available for reservation.',
        { statusCode: 409, code: 'RESOURCE_NOT_AVAILABLE' },
      )
    }

    const reservedResource = await Resource.findOneAndUpdate(
      {
        _id: resource._id,
        ownerId: user._id,
        format: 'physical',
        moderationStatus: 'published',
        availabilityStatus: 'available',
      },
      {
        $set: { availabilityStatus: 'borrowed' },
      },
      { new: true, session },
    )

    if (!reservedResource) {
      throw new HttpValidationError(
        'This physical resource is no longer available for reservation.',
        { statusCode: 409, code: 'RESOURCE_NOT_AVAILABLE' },
      )
    }

    if (typeof afterReserveHook === 'function') {
      await afterReserveHook({ session, resource: reservedResource, target })
    }

    const now = new Date()
    const updatedTarget = await BorrowRequest.findOneAndUpdate(
      {
        _id: target._id,
        ownerId: user._id,
        status: 'pending',
      },
      {
        $set: {
          status: 'approved',
          decisionBy: user._id,
          decisionAt: now,
          decisionReason: payload.decisionReason || '',
          approvedDurationDays,
        },
        $push: {
          statusHistory: {
            status: 'approved',
            changedBy: user._id,
            changedAt: now,
            note:
              payload.decisionReason ||
              `Approved for ${approvedDurationDays} days.`,
          },
        },
      },
      { new: true, runValidators: true, session },
    )

    if (!updatedTarget) {
      throw new HttpValidationError(
        'Borrow request is no longer pending.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    await BorrowRequest.updateMany(
      {
        resourceId: resource._id,
        _id: { $ne: updatedTarget._id },
        status: 'pending',
      },
      {
        $set: {
          status: 'rejected',
          decisionBy: user._id,
          decisionAt: now,
          decisionReason: COMPETING_REJECTION_REASON,
        },
        $push: {
          statusHistory: {
            status: 'rejected',
            changedBy: user._id,
            changedAt: now,
            note: COMPETING_REJECTION_REASON,
          },
        },
      },
      { session },
    )

    return updatedTarget
  })

  const populated = await BorrowRequest.findById(approvedDoc._id)
    .populate('resourceId', POPULATE_RESOURCE_FIELDS)
    .populate('borrowerId', POPULATE_USER_FIELDS)
    .populate('ownerId', POPULATE_USER_FIELDS)

  return formatBorrowRequest(populated, { viewer: user })
}

export async function rejectBorrowRequest({ user, borrowRequestId, body }) {
  assertOwnerEligibility(user, { action: 'reject' })
  const validId = validateBorrowRequestId(borrowRequestId)
  const payload = validateRejectPayload(body)

  const existing = await BorrowRequest.findById(validId)
  assertBorrowParticipant(existing, user, { requiredRole: 'owner' })

  if (existing.status !== 'pending') {
    throw new HttpValidationError(
      'Only pending borrow requests can be rejected.',
      { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
    )
  }

  const now = new Date()
  let updated
  try {
    updated = await BorrowRequest.findOneAndUpdate(
      {
        _id: existing._id,
        ownerId: user._id,
        status: 'pending',
      },
      {
        $set: {
          status: 'rejected',
          decisionBy: user._id,
          decisionAt: now,
          decisionReason: payload.decisionReason || '',
        },
        $push: {
          statusHistory: {
            status: 'rejected',
            changedBy: user._id,
            changedAt: now,
            note:
              payload.decisionReason ||
              'Borrow request declined by resource owner.',
          },
        },
      },
      { new: true, runValidators: true },
    )
      .populate('resourceId', POPULATE_RESOURCE_FIELDS)
      .populate('borrowerId', POPULATE_USER_FIELDS)
      .populate('ownerId', POPULATE_USER_FIELDS)
  } catch (error) {
    throw mapBorrowPersistenceError(error)
  }

  if (!updated) {
    throw new HttpValidationError(
      'Only pending borrow requests can be rejected.',
      { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
    )
  }

  return formatBorrowRequest(updated, { viewer: user, now })
}

export async function cancelBorrowRequest({
  user,
  borrowRequestId,
  body,
  afterCancelHook = null,
  checkOpenHold = hasOpenBorrowHold,
}) {
  assertStudentBorrowerEligibility(user, { action: 'complete_existing' })
  const validId = validateBorrowRequestId(borrowRequestId)
  const payload = validateCancelPayload(body)

  const existing = await BorrowRequest.findById(validId)
  const viewerRole = assertBorrowParticipant(existing, user, {
    requiredRole: 'any',
  })

  if (existing.status === 'pending') {
    if (viewerRole !== 'borrower') {
      throw new HttpValidationError(
        'Only the borrower can cancel a pending borrow request.',
        { statusCode: 403, code: 'NOT_BORROW_BORROWER' },
      )
    }

    const now = new Date()
    const historyNote =
      payload.reason || 'Pending borrow request cancelled by borrower.'

    const cancellationSet = {
      status: 'cancelled',
      'cancellation.cancelledAt': now,
      'cancellation.cancelledBy': user._id,
    }
    if (payload.reason) {
      cancellationSet['cancellation.reason'] = payload.reason
    }

    let updated
    try {
      updated = await BorrowRequest.findOneAndUpdate(
        {
          _id: existing._id,
          borrowerId: user._id,
          status: 'pending',
        },
        {
          $set: cancellationSet,
          $push: {
            statusHistory: {
              status: 'cancelled',
              changedBy: user._id,
              changedAt: now,
              note: historyNote,
            },
          },
        },
        { new: true, runValidators: true },
      )
        .populate('resourceId', POPULATE_RESOURCE_FIELDS)
        .populate('borrowerId', POPULATE_USER_FIELDS)
        .populate('ownerId', POPULATE_USER_FIELDS)
    } catch (error) {
      throw mapBorrowPersistenceError(error)
    }

    if (!updated) {
      throw new HttpValidationError(
        'Borrow request is no longer pending cancellation.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    return formatBorrowRequest(updated, { viewer: user, now })
  }

  if (existing.status !== 'approved') {
    throw new HttpValidationError(
      existing.status === 'active' || existing.status === 'return_requested'
        ? 'Active or return-requested borrowings cannot be cancelled.'
        : 'Only pending or approved borrow requests can be cancelled.',
      { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
    )
  }

  const cancelledDoc = await runBorrowTransaction(async (session) => {
    const target = await BorrowRequest.findById(validId).session(session)
    const txViewerRole = assertBorrowParticipant(target, user, {
      requiredRole: 'any',
    })

    if (target.status !== 'approved' || target.borrowedAt) {
      throw new HttpValidationError(
        target.status === 'active' || target.status === 'return_requested'
          ? 'Active or return-requested borrowings cannot be cancelled.'
          : 'Only pending or approved borrow requests can be cancelled.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    const now = new Date()
    const historyNote =
      payload.reason ||
      (txViewerRole === 'owner'
        ? 'Approved borrow reservation cancelled by resource owner.'
        : 'Approved borrow reservation cancelled by borrower.')

    const cancellationSet = {
      status: 'cancelled',
      'cancellation.cancelledAt': now,
      'cancellation.cancelledBy': user._id,
    }
    if (payload.reason) {
      cancellationSet['cancellation.reason'] = payload.reason
    }

    const updatedTarget = await BorrowRequest.findOneAndUpdate(
      {
        _id: target._id,
        status: 'approved',
        borrowedAt: null,
        $or: [{ borrowerId: user._id }, { ownerId: user._id }],
      },
      {
        $set: cancellationSet,
        $push: {
          statusHistory: {
            status: 'cancelled',
            changedBy: user._id,
            changedAt: now,
            note: historyNote,
          },
        },
      },
      { new: true, runValidators: true, session },
    )

    if (!updatedTarget) {
      throw new HttpValidationError(
        'Borrow reservation is no longer approved for cancellation.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    const otherOpenHold = await checkOpenHold(target.resourceId, { session })
    const resource = await Resource.findById(target.resourceId).session(session)

    if (!otherOpenHold && resource) {
      if (resource.moderationStatus === 'published') {
        await Resource.updateOne(
          {
            _id: resource._id,
            moderationStatus: 'published',
            availabilityStatus: { $in: ['borrowed', 'due_soon'] },
          },
          { $set: { availabilityStatus: 'available' } },
          { session },
        )
      } else {
        await Resource.updateOne(
          {
            _id: resource._id,
            moderationStatus: { $ne: 'published' },
            availabilityStatus: { $in: ['borrowed', 'due_soon', 'available'] },
          },
          { $set: { availabilityStatus: 'unavailable' } },
          { session },
        )
      }
    }

    if (typeof afterCancelHook === 'function') {
      await afterCancelHook({
        session,
        borrowRequest: updatedTarget,
        resource,
      })
    }

    return updatedTarget
  })

  const populated = await BorrowRequest.findById(cancelledDoc._id)
    .populate('resourceId', POPULATE_RESOURCE_FIELDS)
    .populate('borrowerId', POPULATE_USER_FIELDS)
    .populate('ownerId', POPULATE_USER_FIELDS)

  return formatBorrowRequest(populated, { viewer: user })
}

export async function confirmBorrowHandover({
  user,
  borrowRequestId,
  body,
  afterHandoverHook = null,
}) {
  assertStudentBorrowerEligibility(user, { action: 'complete_existing' })
  const validId = validateBorrowRequestId(borrowRequestId)
  const payload = validateHandoverConfirmPayload(body)

  const handoverResult = await runBorrowTransaction(async (session) => {
    const target = await BorrowRequest.findById(validId).session(session)
    const viewerRole = assertBorrowParticipant(target, user, {
      requiredRole: 'any',
    })

    if (target.status !== 'approved' || target.borrowedAt) {
      throw new HttpValidationError(
        target.status === 'active' || target.status === 'return_requested'
          ? 'Physical handover has already been completed for this borrowing.'
          : 'Only approved borrow reservations can confirm physical handover.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    const durationDays = target.approvedDurationDays
    if (!BORROW_DURATIONS.includes(durationDays)) {
      throw new HttpValidationError(
        'Approved borrow reservation is missing a valid borrowing duration.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    const isOwner = viewerRole === 'owner'
    const selfField = isOwner
      ? 'handover.ownerConfirmedAt'
      : 'handover.borrowerConfirmedAt'
    const otherField = isOwner
      ? 'handover.borrowerConfirmedAt'
      : 'handover.ownerConfirmedAt'

    const selfConfirmedAt = isOwner
      ? target.handover?.ownerConfirmedAt
      : target.handover?.borrowerConfirmedAt
    const otherConfirmedAt = isOwner
      ? target.handover?.borrowerConfirmedAt
      : target.handover?.ownerConfirmedAt

    if (selfConfirmedAt) {
      throw new HttpValidationError(
        'You have already confirmed physical handover for this borrowing.',
        { statusCode: 409, code: 'HANDOVER_ALREADY_CONFIRMED' },
      )
    }

    const resource = await Resource.findById(target.resourceId).session(session)
    if (
      !resource ||
      resource.format !== 'physical' ||
      resource.moderationStatus !== 'published' ||
      resource.availabilityStatus !== 'borrowed'
    ) {
      throw new HttpValidationError(
        'Resource reservation is no longer valid for handover activation.',
        { statusCode: 409, code: 'RESOURCE_NOT_HELD' },
      )
    }

    const existingPickupNote =
      typeof target.handover?.pickupLocationNote === 'string'
        ? target.handover.pickupLocationNote.trim()
        : ''
    const shouldSetPickupNote =
      Boolean(payload.pickupLocationNote) && !existingPickupNote

    const now = new Date()
    const isActivating = Boolean(otherConfirmedAt)

    const filter = {
      _id: target._id,
      status: 'approved',
      borrowedAt: null,
      dueDate: null,
      [selfField]: null,
      ...(isOwner ? { ownerId: user._id } : { borrowerId: user._id }),
      ...(isActivating
        ? { [otherField]: { $ne: null } }
        : { [otherField]: null }),
    }

    const setUpdate = {
      [selfField]: now,
      ...(shouldSetPickupNote
        ? { 'handover.pickupLocationNote': payload.pickupLocationNote }
        : {}),
    }

    let historyEntry
    if (isActivating) {
      const dueDate = new Date(now.getTime() + durationDays * MS_PER_DAY)
      setUpdate.status = 'active'
      setUpdate.borrowedAt = now
      setUpdate.dueDate = dueDate
      historyEntry = {
        status: 'active',
        changedBy: user._id,
        changedAt: now,
        note: isOwner
          ? 'Owner confirmed physical handover; borrowing is now active.'
          : 'Borrower confirmed physical handover; borrowing is now active.',
      }
    } else {
      historyEntry = {
        status: 'approved',
        changedBy: user._id,
        changedAt: now,
        note: isOwner
          ? 'Owner confirmed physical handover; awaiting borrower confirmation.'
          : 'Borrower confirmed physical handover; awaiting owner confirmation.',
      }
    }

    const updatedTarget = await BorrowRequest.findOneAndUpdate(
      filter,
      {
        $set: setUpdate,
        $push: { statusHistory: historyEntry },
      },
      { new: true, runValidators: true, session },
    )

    if (!updatedTarget) {
      throw new HttpValidationError(
        'Handover confirmation conflicted with a concurrent borrowing update.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    if (typeof afterHandoverHook === 'function') {
      await afterHandoverHook({
        session,
        borrowRequest: updatedTarget,
        resource,
      })
    }

    return updatedTarget
  })

  const populated = await BorrowRequest.findById(handoverResult._id)
    .populate('resourceId', POPULATE_RESOURCE_FIELDS)
    .populate('borrowerId', POPULATE_USER_FIELDS)
    .populate('ownerId', POPULATE_USER_FIELDS)

  return formatBorrowRequest(populated, { viewer: user })
}

export async function requestBorrowReturn({ user, borrowRequestId, body }) {
  assertStudentBorrowerEligibility(user, { action: 'complete_existing' })
  const validId = validateBorrowRequestId(borrowRequestId)
  const payload = validateReturnRequestPayload(body)

  const existing = await BorrowRequest.findById(validId)
  assertBorrowParticipant(existing, user, { requiredRole: 'borrower' })

  if (existing.status !== 'active' || existing.returnInfo?.initiatedAt) {
    throw new HttpValidationError(
      existing.status === 'return_requested'
        ? 'A return request has already been submitted for this borrowing.'
        : 'Only active borrowings can initiate a return request.',
      { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
    )
  }

  const now = new Date()
  const returnSet = {
    status: 'return_requested',
    'returnInfo.initiatedAt': now,
    'returnInfo.initiatedBy': user._id,
  }
  if (payload.note) {
    returnSet['returnInfo.borrowerNote'] = payload.note
  }

  let updated
  try {
    updated = await BorrowRequest.findOneAndUpdate(
      {
        _id: existing._id,
        borrowerId: user._id,
        status: 'active',
        'returnInfo.initiatedAt': null,
      },
      {
        $set: returnSet,
        $push: {
          statusHistory: {
            status: 'return_requested',
            changedBy: user._id,
            changedAt: now,
            note: payload.note || 'Return initiated by borrower.',
          },
        },
      },
      { new: true, runValidators: true },
    )
      .populate('resourceId', POPULATE_RESOURCE_FIELDS)
      .populate('borrowerId', POPULATE_USER_FIELDS)
      .populate('ownerId', POPULATE_USER_FIELDS)
  } catch (error) {
    throw mapBorrowPersistenceError(error)
  }

  if (!updated) {
    throw new HttpValidationError(
      'Borrowing is no longer active for return initiation.',
      { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
    )
  }

  return formatBorrowRequest(updated, { viewer: user, now })
}

export async function confirmBorrowReturn({
  user,
  borrowRequestId,
  body,
  nowOverride = null,
  afterReturnHook = null,
  checkOpenHold = hasOpenBorrowHold,
}) {
  assertOwnerEligibility(user, { action: 'complete_existing' })
  const validId = validateBorrowRequestId(borrowRequestId)
  const payload = validateConfirmReturnPayload(body)

  const confirmedDoc = await runBorrowTransaction(async (session) => {
    const target = await BorrowRequest.findById(validId).session(session)
    assertBorrowParticipant(target, user, { requiredRole: 'owner' })

    if (
      target.status !== 'return_requested' ||
      !target.returnInfo?.initiatedAt ||
      target.returnInfo?.confirmedAt
    ) {
      throw new HttpValidationError(
        target.status === 'returned'
          ? 'This borrowing return has already been confirmed.'
          : 'Only return-requested borrowings initiated by the borrower can be confirmed.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    const now = nowOverride instanceof Date ? nowOverride : new Date()
    const { isOverdue } = calculateOverdue(target, now)

    const confirmSet = {
      status: 'returned',
      actualReturnedAt: now,
      wasOverdue: isOverdue,
      'returnInfo.confirmedAt': now,
      'returnInfo.confirmedBy': user._id,
      'returnInfo.condition': payload.condition,
      'returnInfo.punctuality': payload.punctuality,
    }
    if (payload.ownerNote) {
      confirmSet['returnInfo.ownerNote'] = payload.ownerNote
    }

    const updatedTarget = await BorrowRequest.findOneAndUpdate(
      {
        _id: target._id,
        ownerId: user._id,
        status: 'return_requested',
        'returnInfo.initiatedAt': { $ne: null },
        'returnInfo.confirmedAt': null,
      },
      {
        $set: confirmSet,
        $push: {
          statusHistory: {
            status: 'returned',
            changedBy: user._id,
            changedAt: now,
            note:
              payload.ownerNote ||
              `Physical return confirmed by owner (${payload.condition}, ${payload.punctuality}).`,
          },
        },
      },
      { new: true, runValidators: true, session },
    )

    if (!updatedTarget) {
      throw new HttpValidationError(
        'Borrowing return is no longer awaiting owner confirmation.',
        { statusCode: 409, code: 'INVALID_STATUS_TRANSITION' },
      )
    }

    const otherOpenHold = await checkOpenHold(target.resourceId, { session })
    const resource = await Resource.findById(target.resourceId).session(session)
    const isRestorableCondition =
      payload.condition === 'Excellent' || payload.condition === 'Good'

    if (resource && !otherOpenHold) {
      if (!isRestorableCondition || resource.moderationStatus !== 'published') {
        await Resource.updateOne(
          {
            _id: resource._id,
            availabilityStatus: { $in: ['borrowed', 'due_soon', 'available'] },
          },
          { $set: { availabilityStatus: 'unavailable' } },
          { session },
        )
      } else {
        await Resource.updateOne(
          {
            _id: resource._id,
            moderationStatus: 'published',
            availabilityStatus: { $in: ['borrowed', 'due_soon'] },
          },
          { $set: { availabilityStatus: 'available' } },
          { session },
        )
      }
    }

    if (typeof afterReturnHook === 'function') {
      await afterReturnHook({
        session,
        borrowRequest: updatedTarget,
        resource,
      })
    }

    return updatedTarget
  })

  const populated = await BorrowRequest.findById(confirmedDoc._id)
    .populate('resourceId', POPULATE_RESOURCE_FIELDS)
    .populate('borrowerId', POPULATE_USER_FIELDS)
    .populate('ownerId', POPULATE_USER_FIELDS)

  return formatBorrowRequest(populated, { viewer: user })
}
