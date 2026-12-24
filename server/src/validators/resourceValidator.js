import mongoose from 'mongoose'
import {
  ACADEMIC_YEARS,
  ACADEMIC_YEAR_BUCKETS,
  AVAILABILITY_STATUSES,
  DIGITAL_PERMISSIONS,
  DIGITAL_RESOURCE_TYPES,
  LENDING_DURATIONS,
  PHYSICAL_CONDITIONS,
  PHYSICAL_RESOURCE_TYPES,
  RESOURCE_DEPARTMENTS,
  RESOURCE_FORMATS,
  RESOURCE_TYPES,
  VISIBILITY_OPTIONS,
  deriveAcademicYearBucket,
} from '../models/Resource.js'

const FORBIDDEN_CLIENT_FIELDS = [
  'ownerId',
  'moderationStatus',
  'availabilityStatus',
  'slug',
  'storageKey',
  'coverImage',
  'documentFile',
  'academicYearBucket',
]

export class HttpValidationError extends Error {
  constructor(message, { statusCode = 400, code = 'VALIDATION_ERROR', errors = {} } = {}) {
    super(message)
    this.name = 'HttpValidationError'
    this.statusCode = statusCode
    this.code = code
    this.errors = errors
  }
}

function parseBooleanInput(rawValue) {
  if (typeof rawValue === 'boolean') return rawValue
  if (typeof rawValue === 'string') {
    const normalized = rawValue.trim().toLowerCase()
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') {
      return true
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'no') {
      return false
    }
  }
  return null
}

function parseIntegerInput(rawValue) {
  if (typeof rawValue === 'number' && Number.isInteger(rawValue)) {
    return rawValue
  }
  if (typeof rawValue === 'string' && /^-?\d+$/.test(rawValue.trim())) {
    return Number.parseInt(rawValue.trim(), 10)
  }
  return null
}

export function validateCreateResourceBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpValidationError('Request body must be a valid object.', {
      statusCode: 400,
      errors: { body: 'Invalid request body.' },
    })
  }

  for (const forbidden of FORBIDDEN_CLIENT_FIELDS) {
    if (
      Object.prototype.hasOwnProperty.call(body, forbidden) &&
      body[forbidden] !== undefined &&
      body[forbidden] !== ''
    ) {
      throw new HttpValidationError(
        `Field "${forbidden}" cannot be set by the client.`,
        {
          statusCode: 400,
          code: 'FORBIDDEN_CLIENT_FIELD',
          errors: {
            [forbidden]: `Field "${forbidden}" is managed by the server.`,
          },
        },
      )
    }
  }

  const errors = {}

  const title = typeof body.title === 'string' ? body.title.trim() : ''
  if (!title) {
    errors.title = 'Resource title is required.'
  } else if (title.length < 3 || title.length > 180) {
    errors.title = 'Resource title must be between 3 and 180 characters.'
  }

  const description =
    typeof body.description === 'string' ? body.description.trim() : ''
  if (!description) {
    errors.description = 'Resource description is required.'
  } else if (description.length < 10 || description.length > 2000) {
    errors.description = 'Resource description must be between 10 and 2000 characters.'
  }

  const format =
    typeof body.format === 'string' ? body.format.trim().toLowerCase() : ''
  if (!RESOURCE_FORMATS.includes(format)) {
    errors.format = 'Format must be either physical or digital.'
  }

  const resourceType =
    typeof body.resourceType === 'string' ? body.resourceType.trim() : ''
  if (!resourceType) {
    errors.resourceType = 'Resource type is required.'
  } else if (format === 'physical' && !PHYSICAL_RESOURCE_TYPES.includes(resourceType)) {
    errors.resourceType = `Physical resourceType must be one of: ${PHYSICAL_RESOURCE_TYPES.join(', ')}.`
  } else if (format === 'digital' && !DIGITAL_RESOURCE_TYPES.includes(resourceType)) {
    errors.resourceType = `Digital resourceType must be one of: ${DIGITAL_RESOURCE_TYPES.join(', ')}.`
  } else if (!RESOURCE_TYPES.includes(resourceType)) {
    errors.resourceType = 'Resource type is not supported.'
  }

  const department =
    typeof body.department === 'string' ? body.department.trim() : ''
  if (!department || !RESOURCE_DEPARTMENTS.includes(department)) {
    errors.department = `Department must be one of: ${RESOURCE_DEPARTMENTS.join(', ')}.`
  }

  const subject = typeof body.subject === 'string' ? body.subject.trim() : ''
  if (!subject) {
    errors.subject = 'Subject is required.'
  } else if (subject.length < 2 || subject.length > 120) {
    errors.subject = 'Subject must be between 2 and 120 characters.'
  }

  const courseCode =
    typeof body.courseCode === 'string' ? body.courseCode.trim().toUpperCase() : ''
  if (courseCode.length > 30) {
    errors.courseCode = 'Course code must be 30 characters or fewer.'
  }

  const academicYear =
    typeof body.academicYear === 'string' ? body.academicYear.trim() : ''
  if (!ACADEMIC_YEARS.includes(academicYear)) {
    errors.academicYear = `Academic year must be one of: ${ACADEMIC_YEARS.join(', ')}.`
  }
  const academicYearBucket = deriveAcademicYearBucket(academicYear)

  const authorName =
    typeof body.authorName === 'string' ? body.authorName.trim() : ''
  if (!authorName) {
    errors.authorName = 'Author or contributor name is required.'
  } else if (authorName.length < 2 || authorName.length > 120) {
    errors.authorName = 'Author name must be between 2 and 120 characters.'
  }

  const editionOrTerm =
    typeof body.editionOrTerm === 'string' ? body.editionOrTerm.trim() : ''
  if (editionOrTerm.length > 80) {
    errors.editionOrTerm = 'Edition or term must be 80 characters or fewer.'
  }

  const rawVisibility =
    typeof body.visibility === 'string' ? body.visibility.trim().toLowerCase() : 'campus'
  const visibility = rawVisibility || 'campus'
  if (!VISIBILITY_OPTIONS.includes(visibility)) {
    errors.visibility = `Visibility must be one of: ${VISIBILITY_OPTIONS.join(', ')}.`
  }

  const integrityAccepted = parseBooleanInput(body.integrityAccepted)
  if (integrityAccepted !== true) {
    errors.integrityAccepted = 'You must accept the academic integrity confirmation.'
  }

  const sanitized = {
    title,
    description,
    format,
    resourceType,
    department,
    subject,
    courseCode,
    academicYear,
    academicYearBucket,
    authorName,
    editionOrTerm,
    visibility,
    integrityAccepted: true,
  }

  if (format === 'physical') {
    if (body.accessPermission !== undefined && body.accessPermission !== '') {
      errors.accessPermission =
        'Access permission is only allowed for digital resources.'
    }

    const condition =
      typeof body.condition === 'string' ? body.condition.trim() : ''
    if (!PHYSICAL_CONDITIONS.includes(condition)) {
      errors.condition = `Condition must be one of: ${PHYSICAL_CONDITIONS.join(', ')}.`
    }

    const lendingDurationDays = parseIntegerInput(body.lendingDurationDays)
    if (!LENDING_DURATIONS.includes(lendingDurationDays)) {
      errors.lendingDurationDays = 'Lending duration must be 7, 14, or 21 days.'
    }

    let availableImmediately = true
    if (
      body.availableImmediately !== undefined &&
      body.availableImmediately !== ''
    ) {
      const parsedAvail = parseBooleanInput(body.availableImmediately)
      if (parsedAvail === null) {
        errors.availableImmediately = 'availableImmediately must be a boolean.'
      } else {
        availableImmediately = parsedAvail
      }
    }

    sanitized.condition = condition
    sanitized.lendingDurationDays = lendingDurationDays
    sanitized.availableImmediately = availableImmediately
    sanitized.availabilityStatus = availableImmediately ? 'available' : 'unavailable'
  } else if (format === 'digital') {
    if (body.condition !== undefined && body.condition !== '') {
      errors.condition = 'Condition is only allowed for physical resources.'
    }
    if (
      body.lendingDurationDays !== undefined &&
      body.lendingDurationDays !== ''
    ) {
      errors.lendingDurationDays =
        'Lending duration is only allowed for physical resources.'
    }
    if (
      body.availableImmediately !== undefined &&
      body.availableImmediately !== ''
    ) {
      errors.availableImmediately =
        'availableImmediately is only allowed for physical resources.'
    }

    const accessPermission =
      typeof body.accessPermission === 'string'
        ? body.accessPermission.trim().toLowerCase()
        : ''
    if (!DIGITAL_PERMISSIONS.includes(accessPermission)) {
      errors.accessPermission = `Access permission must be one of: ${DIGITAL_PERMISSIONS.join(', ')}.`
    }

    sanitized.accessPermission = accessPermission
    sanitized.availabilityStatus = 'available'
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError(
      'Validation failed. Please review the submitted resource fields.',
      { statusCode: 400, errors },
    )
  }

  return sanitized
}

export function validateDiscoverQuery(query = {}) {
  const errors = {}

  const format =
    typeof query.format === 'string' && query.format.trim()
      ? query.format.trim().toLowerCase()
      : null
  if (format && !RESOURCE_FORMATS.includes(format)) {
    errors.format = 'Format must be either physical or digital.'
  }

  const department =
    typeof query.department === 'string' && query.department.trim()
      ? query.department.trim()
      : null
  if (department && !RESOURCE_DEPARTMENTS.includes(department)) {
    errors.department = 'Invalid department filter.'
  }

  const subject =
    typeof query.subject === 'string' && query.subject.trim()
      ? query.subject.trim()
      : null
  if (subject && subject.length > 120) {
    errors.subject = 'Subject filter is too long.'
  }

  const academicYearBucket =
    typeof query.academicYearBucket === 'string' && query.academicYearBucket.trim()
      ? query.academicYearBucket.trim()
      : null
  if (
    academicYearBucket &&
    !ACADEMIC_YEAR_BUCKETS.includes(academicYearBucket)
  ) {
    errors.academicYearBucket = 'Invalid academicYearBucket filter.'
  }

  const resourceType =
    typeof query.resourceType === 'string' && query.resourceType.trim()
      ? query.resourceType.trim()
      : null
  if (resourceType && !RESOURCE_TYPES.includes(resourceType)) {
    errors.resourceType = 'Invalid resourceType filter.'
  }

  const availabilityStatus =
    typeof query.availabilityStatus === 'string' && query.availabilityStatus.trim()
      ? query.availabilityStatus.trim().toLowerCase()
      : null
  if (
    availabilityStatus &&
    !AVAILABILITY_STATUSES.includes(availabilityStatus)
  ) {
    errors.availabilityStatus = 'Invalid availabilityStatus filter.'
  }

  const search =
    typeof query.q === 'string' && query.q.trim() ? query.q.trim().slice(0, 120) : ''

  const sort =
    typeof query.sort === 'string' && query.sort.trim()
      ? query.sort.trim().toLowerCase()
      : 'newest'
  if (sort !== 'newest' && sort !== 'oldest') {
    errors.sort = 'Sort must be newest or oldest.'
  }

  let page = 1
  if (query.page !== undefined && query.page !== '') {
    const parsedPage = parseIntegerInput(query.page)
    if (!parsedPage || parsedPage < 1) {
      errors.page = 'Page must be a positive integer.'
    } else {
      page = parsedPage
    }
  }

  let limit = 12
  if (query.limit !== undefined && query.limit !== '') {
    const parsedLimit = parseIntegerInput(query.limit)
    if (!parsedLimit || parsedLimit < 1 || parsedLimit > 50) {
      errors.limit = 'Limit must be an integer between 1 and 50.'
    } else {
      limit = parsedLimit
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpValidationError('Invalid discovery query parameters.', {
      statusCode: 400,
      errors,
    })
  }

  return {
    format,
    department,
    subject,
    academicYearBucket,
    resourceType,
    availabilityStatus,
    search,
    sort,
    page,
    limit,
  }
}

export function validateResourceId(id) {
  if (!id || !mongoose.isValidObjectId(id)) {
    throw new HttpValidationError('Invalid resource ID.', {
      statusCode: 400,
      code: 'INVALID_RESOURCE_ID',
      errors: { id: 'Invalid resource identifier.' },
    })
  }
  return String(id)
}
