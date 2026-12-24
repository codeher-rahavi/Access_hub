import mongoose from 'mongoose'
import {
  BORROW_DURATIONS,
  BORROW_STATUSES,
  RETURN_CONDITIONS,
  RETURN_PUNCTUALITY_OPTIONS,
} from '../models/BorrowRequest.js'
import { HttpValidationError } from './resourceValidator.js'

export const FORBIDDEN_CLIENT_FIELDS = [
  'ownerId',
  'borrowerId',
  'status',
  'decisionBy',
  'decisionAt',
  'approvedDurationDays',
  'borrowedAt',
  'dueDate',
  'actualReturnedAt',
  'wasOverdue',
  'statusHistory',
  'handover',
  'returnInfo',
  'cancellation',
]

const CREATE_ALLOWED_FIELDS = new Set([
  'resourceId',
  'requestedDurationDays',
  'proposedReturnDate',
  'borrowerMessage',
])

export const BORROW_LIST_FILTER_STATUSES = [
  'all',
  ...BORROW_STATUSES,
  'overdue',
  'completed',
]

export const BORROW_LIST_SORT_OPTIONS = [
  'newest',
  'oldest',
  'due_asc',
  'due_desc',
]

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function normalizeOptionalObject(body) {
  if (body === undefined || body === null) {
    return {}
  }
  if (!isPlainObject(body)) {
    throw new HttpValidationError('Request body must be a JSON object.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors: { body: 'Invalid request body.' },
    })
  }
  return body
}

function rejectForbiddenClientFields(body, { allowFields = [] } = {}) {
  const allowed = new Set(allowFields)
  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (allowed.has(field)) continue
    if (
      Object.prototype.hasOwnProperty.call(body, field) &&
      body[field] !== undefined
    ) {
      throw new HttpValidationError(
        `Field "${field}" is server-managed and cannot be set by the client.`,
        {
          statusCode: 400,
          code: 'FORBIDDEN_CLIENT_FIELD',
          errors: {
            [field]: `Field "${field}" cannot be supplied by the client.`,
          },
        },
      )
    }
  }
}

function rejectUnexpectedFields(body, allowedFieldsSet) {
  for (const key of Object.keys(body)) {
    if (!allowedFieldsSet.has(key)) {
      throw new HttpValidationError(
        `Unexpected field "${key}" in request payload.`,
        {
          statusCode: 400,
          code: 'UNEXPECTED_CLIENT_FIELD',
          errors: {
            [key]: `Field "${key}" is not accepted for this operation.`,
          },
        },
      )
    }
  }
}

function parseStrictInteger(rawValue) {
  if (typeof rawValue === 'number' && Number.isInteger(rawValue)) {
    return rawValue
  }
  if (typeof rawValue === 'string' && /^-?\d+$/.test(rawValue.trim())) {
    return Number.parseInt(rawValue.trim(), 10)
  }
  return null
}

function validateOptionalTrimmedString(rawValue, fieldName, maxLength, errors) {
  if (rawValue === undefined || rawValue === null) {
    return ''
  }
  if (typeof rawValue !== 'string') {
    errors[fieldName] = `${fieldName} must be a string.`
    return ''
  }
  const trimmed = rawValue.trim()
  if (trimmed.length > maxLength) {
    errors[fieldName] = `${fieldName} must be ${maxLength} characters or fewer.`
  }
  return trimmed
}

function parseOptionalDate(rawValue, fieldName, errors) {
  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return null
  }
  if (typeof rawValue === 'boolean' || typeof rawValue === 'number') {
    errors[fieldName] = `${fieldName} must be a valid ISO date string.`
    return null
  }
  const parsed = rawValue instanceof Date ? new Date(rawValue.getTime()) : new Date(rawValue)
  if (Number.isNaN(parsed.getTime())) {
    errors[fieldName] = `${fieldName} must be a valid date.`
    return null
  }
  return parsed
}

export function validateBorrowRequestId(id, fieldName = 'id') {
  const isStringOrObjectId =
    typeof id === 'string' || id instanceof mongoose.Types.ObjectId
  if (!id || !isStringOrObjectId || !mongoose.isValidObjectId(id)) {
    throw new HttpValidationError('Invalid borrow request ID.', {
      statusCode: 400,
      code: 'INVALID_BORROW_REQUEST_ID',
      errors: { [fieldName]: 'Invalid identifier.' },
    })
  }
  return String(id)
}

export function validateCreateBorrowRequestBody(body) {
  if (!isPlainObject(body) || Object.keys(body).length === 0) {
    throw new HttpValidationError('Borrow request payload must be a non-empty object.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors: { body: 'Borrow request details are required.' },
    })
  }

  rejectForbiddenClientFields(body)
  rejectUnexpectedFields(body, CREATE_ALLOWED_FIELDS)

  const errors = {}

  const rawResourceId =
    typeof body.resourceId === 'string' ? body.resourceId.trim() : ''
  if (!rawResourceId || !mongoose.isValidObjectId(rawResourceId)) {
    errors.resourceId = 'A valid resourceId is required.'
  }

  const requestedDurationDays = parseStrictInteger(body.requestedDurationDays)
  if (
    requestedDurationDays === null ||
    !BORROW_DURATIONS.includes(requestedDurationDays)
  ) {
    errors.requestedDurationDays =
      'Requested borrowing duration must be 7, 14, or 21 days.'
  }

  const proposedReturnDate = parseOptionalDate(
    body.proposedReturnDate,
    'proposedReturnDate',
    errors,
  )

  const borrowerMessage = validateOptionalTrimmedString(
    body.borrowerMessage,
    'borrowerMessage',
    1000,
    errors,
  )

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError(
      'Validation failed. Please review your borrow request details.',
      { statusCode: 400, code: 'VALIDATION_ERROR', errors },
    )
  }

  return {
    resourceId: rawResourceId,
    requestedDurationDays,
    proposedReturnDate,
    borrowerMessage,
  }
}

export function validateBorrowListQuery(
  query = {},
  { allowResourceFilter = false } = {},
) {
  if (query !== undefined && query !== null && !isPlainObject(query)) {
    throw new HttpValidationError('Invalid query parameters.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors: { query: 'Query must be an object.' },
    })
  }

  const safeQuery = query || {}
  const errors = {}

  const rawStatus =
    typeof safeQuery.status === 'string' && safeQuery.status.trim()
      ? safeQuery.status.trim().toLowerCase()
      : 'all'
  if (!BORROW_LIST_FILTER_STATUSES.includes(rawStatus)) {
    errors.status = `Status filter must be one of: ${BORROW_LIST_FILTER_STATUSES.join(', ')}.`
  }

  const search =
    typeof safeQuery.q === 'string' && safeQuery.q.trim()
      ? safeQuery.q.trim()
      : ''
  if (search.length > 120) {
    errors.q = 'Search query must be 120 characters or fewer.'
  }

  const sort =
    typeof safeQuery.sort === 'string' && safeQuery.sort.trim()
      ? safeQuery.sort.trim().toLowerCase()
      : 'newest'
  if (!BORROW_LIST_SORT_OPTIONS.includes(sort)) {
    errors.sort = `Sort must be one of: ${BORROW_LIST_SORT_OPTIONS.join(', ')}.`
  }

  let page = 1
  if (safeQuery.page !== undefined && safeQuery.page !== '') {
    const parsedPage = parseStrictInteger(safeQuery.page)
    if (!parsedPage || parsedPage < 1) {
      errors.page = 'Page must be a positive integer.'
    } else {
      page = parsedPage
    }
  }

  let limit = 12
  if (safeQuery.limit !== undefined && safeQuery.limit !== '') {
    const parsedLimit = parseStrictInteger(safeQuery.limit)
    if (!parsedLimit || parsedLimit < 1 || parsedLimit > 50) {
      errors.limit = 'Limit must be an integer between 1 and 50.'
    } else {
      limit = parsedLimit
    }
  }

  let resourceId = null
  if (safeQuery.resourceId !== undefined && safeQuery.resourceId !== '') {
    if (!allowResourceFilter) {
      errors.resourceId = 'resourceId filter is not supported for this listing.'
    } else if (
      typeof safeQuery.resourceId !== 'string' ||
      !mongoose.isValidObjectId(safeQuery.resourceId.trim())
    ) {
      errors.resourceId = 'Invalid resourceId filter.'
    } else {
      resourceId = safeQuery.resourceId.trim()
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid borrowing query parameters.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors,
    })
  }

  return {
    status: rawStatus,
    search,
    sort,
    page,
    limit,
    resourceId,
  }
}

export function validateMyBorrowsQuery(query = {}) {
  return validateBorrowListQuery(query, { allowResourceFilter: false })
}

export function validateIncomingRequestsQuery(query = {}) {
  return validateBorrowListQuery(query, { allowResourceFilter: true })
}

export function validateApprovePayload(body) {
  const safeBody = normalizeOptionalObject(body)
  rejectForbiddenClientFields(safeBody, { allowFields: ['approvedDurationDays'] })
  rejectUnexpectedFields(
    safeBody,
    new Set(['approvedDurationDays', 'decisionReason']),
  )

  const errors = {}
  let approvedDurationDays = null
  if (
    safeBody.approvedDurationDays !== undefined &&
    safeBody.approvedDurationDays !== null &&
    safeBody.approvedDurationDays !== ''
  ) {
    const parsed = parseStrictInteger(safeBody.approvedDurationDays)
    if (parsed === null || !BORROW_DURATIONS.includes(parsed)) {
      errors.approvedDurationDays =
        'Approved borrowing duration must be 7, 14, or 21 days.'
    } else {
      approvedDurationDays = parsed
    }
  }

  const decisionReason = validateOptionalTrimmedString(
    safeBody.decisionReason,
    'decisionReason',
    500,
    errors,
  )

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid approval payload.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors,
    })
  }

  return {
    approvedDurationDays,
    decisionReason,
  }
}

export function validateRejectPayload(body) {
  const safeBody = normalizeOptionalObject(body)
  rejectForbiddenClientFields(safeBody)
  rejectUnexpectedFields(safeBody, new Set(['decisionReason']))

  const errors = {}
  const decisionReason = validateOptionalTrimmedString(
    safeBody.decisionReason,
    'decisionReason',
    500,
    errors,
  )

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid rejection payload.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors,
    })
  }

  return { decisionReason }
}

export function validateCancelPayload(body) {
  const safeBody = normalizeOptionalObject(body)
  rejectForbiddenClientFields(safeBody)
  rejectUnexpectedFields(safeBody, new Set(['reason']))

  const errors = {}
  const reason = validateOptionalTrimmedString(
    safeBody.reason,
    'reason',
    500,
    errors,
  )

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid cancellation payload.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors,
    })
  }

  return { reason }
}

export function validateHandoverConfirmPayload(body) {
  const safeBody = normalizeOptionalObject(body)
  rejectForbiddenClientFields(safeBody)
  rejectUnexpectedFields(safeBody, new Set(['pickupLocationNote']))

  const errors = {}
  const pickupLocationNote = validateOptionalTrimmedString(
    safeBody.pickupLocationNote,
    'pickupLocationNote',
    200,
    errors,
  )

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid handover confirmation payload.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors,
    })
  }

  return { pickupLocationNote }
}

export function validateReturnRequestPayload(body) {
  const safeBody = normalizeOptionalObject(body)
  rejectForbiddenClientFields(safeBody)
  rejectUnexpectedFields(safeBody, new Set(['note']))

  const errors = {}
  const note = validateOptionalTrimmedString(safeBody.note, 'note', 500, errors)

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid return request payload.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors,
    })
  }

  return { note }
}

export function validateConfirmReturnPayload(body) {
  const safeBody = normalizeOptionalObject(body)
  rejectForbiddenClientFields(safeBody)
  rejectUnexpectedFields(
    safeBody,
    new Set(['condition', 'punctuality', 'ownerNote']),
  )

  const errors = {}

  const condition =
    typeof safeBody.condition === 'string' ? safeBody.condition.trim() : ''
  if (!RETURN_CONDITIONS.includes(condition)) {
    errors.condition = `Return condition must be one of: ${RETURN_CONDITIONS.join(', ')}.`
  }

  const punctuality =
    typeof safeBody.punctuality === 'string' ? safeBody.punctuality.trim() : ''
  if (!RETURN_PUNCTUALITY_OPTIONS.includes(punctuality)) {
    errors.punctuality = `Punctuality must be one of: ${RETURN_PUNCTUALITY_OPTIONS.join(', ')}.`
  }

  const ownerNote = validateOptionalTrimmedString(
    safeBody.ownerNote,
    'ownerNote',
    500,
    errors,
  )

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid return confirmation payload.', {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      errors,
    })
  }

  return {
    condition,
    punctuality,
    ownerNote,
  }
}
