import mongoose from 'mongoose'
import Resource from '../models/Resource.js'
import {
  deleteStoredFile,
  retrieveStoredFile,
  storeValidatedCover,
  storeValidatedDocument,
} from './storageService.js'
import {
  HttpValidationError,
  validateCreateResourceBody,
  validateDiscoverQuery,
  validateResourceId,
} from '../validators/resourceValidator.js'

const OWNER_PUBLIC_PROJECTION = 'fullName department academicYear'

function buildOwnerIdString(ownerRef) {
  if (!ownerRef) return null
  return String(ownerRef._id || ownerRef)
}

export function canUserAccessPublishedResource(resource, user) {
  if (!resource || !user) return { allowed: false, reason: 'NOT_FOUND' }
  if (resource.moderationStatus !== 'published') {
    return { allowed: false, reason: 'NOT_PUBLISHED' }
  }

  const isOwner = buildOwnerIdString(resource.ownerId) === String(user._id)
  if (isOwner || user.role === 'manager') {
    return { allowed: true, reason: null }
  }

  if (resource.visibility === 'campus') {
    return { allowed: true, reason: null }
  }

  if (resource.visibility === 'department') {
    if (user.department && user.department === resource.department) {
      return { allowed: true, reason: null }
    }
    return { allowed: false, reason: 'DEPARTMENT_RESTRICTED' }
  }

  // User schema currently has no enrolled course list; restrict course-scoped items
  // to owner/manager rather than silently exposing them.
  return { allowed: false, reason: 'COURSE_RESTRICTED' }
}

export function buildVisibilityFilterForUser(user) {
  if (user.role === 'manager') {
    return {}
  }

  const branches = [
    { visibility: 'campus' },
    { ownerId: user._id },
  ]

  if (user.department) {
    branches.push({ visibility: 'department', department: user.department })
  }

  return { $or: branches }
}

export function formatPublicResource(resourceDoc) {
  const plain =
    typeof resourceDoc?.toJSON === 'function'
      ? resourceDoc.toJSON()
      : { ...resourceDoc }

  if (plain.coverImage && typeof plain.coverImage === 'object') {
    delete plain.coverImage.storageKey
  }
  if (plain.documentFile && typeof plain.documentFile === 'object') {
    delete plain.documentFile.storageKey
  }

  const ownerDoc =
    plain.ownerId && typeof plain.ownerId === 'object' && plain.ownerId.fullName
      ? plain.ownerId
      : null

  const owner = ownerDoc
    ? {
        _id: String(ownerDoc._id),
        fullName: ownerDoc.fullName,
        department: ownerDoc.department || '',
        academicYear: ownerDoc.academicYear || '',
      }
    : {
        _id: buildOwnerIdString(plain.ownerId),
      }

  const resourceId = String(plain._id)

  return {
    id: resourceId,
    _id: resourceId,
    slug: plain.slug,
    title: plain.title,
    description: plain.description,
    format: plain.format,
    resourceType: plain.resourceType,
    department: plain.department,
    subject: plain.subject,
    courseCode: plain.courseCode || '',
    academicYear: plain.academicYear,
    academicYearBucket: plain.academicYearBucket,
    authorName: plain.authorName,
    editionOrTerm: plain.editionOrTerm || '',
    visibility: plain.visibility,
    integrityAccepted: plain.integrityAccepted,
    condition: plain.condition ?? null,
    lendingDurationDays: plain.lendingDurationDays ?? null,
    availableImmediately:
      plain.format === 'physical' ? Boolean(plain.availableImmediately) : null,
    availabilityStatus: plain.availabilityStatus,
    accessPermission: plain.accessPermission ?? null,
    coverImage: plain.coverImage
      ? {
          originalName: plain.coverImage.originalName,
          mimeType: plain.coverImage.mimeType,
          sizeBytes: plain.coverImage.sizeBytes,
          url: `/api/resources/${resourceId}/cover`,
        }
      : null,
    documentFile: plain.documentFile
      ? {
          originalName: plain.documentFile.originalName,
          mimeType: plain.documentFile.mimeType,
          sizeBytes: plain.documentFile.sizeBytes,
          sha256: plain.documentFile.sha256,
          url: `/api/resources/${resourceId}/document`,
        }
      : null,
    moderationStatus: plain.moderationStatus,
    owner,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  }
}

export async function createResourceWithFiles({
  user,
  body,
  uploadedFiles = {},
  storageRoot,
  createRecord = (doc) => Resource.create(doc),
}) {
  const coverUpload = uploadedFiles.coverImage || null
  const documentUpload = uploadedFiles.document || null
  const storedKeysToRollback = []

  try {
    const validated = validateCreateResourceBody(body)

    if (validated.format === 'physical' && documentUpload) {
      throw new HttpValidationError(
        'Physical resources cannot include a digital PDF document.',
        {
          statusCode: 400,
          code: 'UNEXPECTED_DOCUMENT_UPLOAD',
          errors: {
            document: 'PDF document is only allowed for digital resources.',
          },
        },
      )
    }

    if (validated.format === 'digital') {
      if (coverUpload) {
        throw new HttpValidationError(
          'Digital resources cannot include a physical cover image.',
          {
            statusCode: 400,
            code: 'UNEXPECTED_COVER_UPLOAD',
            errors: {
              coverImage: 'Cover image is only allowed for physical resources.',
            },
          },
        )
      }
      if (!documentUpload) {
        throw new HttpValidationError(
          'A PDF document upload is required for digital resources.',
          {
            statusCode: 400,
            code: 'DOCUMENT_REQUIRED',
            errors: {
              document: 'Please attach a valid PDF document (max 25 MB).',
            },
          },
        )
      }
    }

    let coverImageMeta
    if (validated.format === 'physical' && coverUpload) {
      coverImageMeta = await storeValidatedCover({
        tempPath: coverUpload.tempPath,
        originalName: coverUpload.originalName,
        mimeType: coverUpload.mimeType,
        storageRoot,
      })
      storedKeysToRollback.push({
        storageKey: coverImageMeta.storageKey,
        expectedPrefix: 'covers',
      })
    }

    let documentFileMeta
    if (validated.format === 'digital' && documentUpload) {
      documentFileMeta = await storeValidatedDocument({
        tempPath: documentUpload.tempPath,
        originalName: documentUpload.originalName,
        mimeType: documentUpload.mimeType,
        storageRoot,
      })
      storedKeysToRollback.push({
        storageKey: documentFileMeta.storageKey,
        expectedPrefix: 'documents',
      })
    }

    // Ownership and moderationStatus are derived strictly on the server.
    const resourcePayload = {
      ownerId: user._id,
      title: validated.title,
      description: validated.description,
      format: validated.format,
      resourceType: validated.resourceType,
      department: validated.department,
      subject: validated.subject,
      courseCode: validated.courseCode,
      academicYear: validated.academicYear,
      academicYearBucket: validated.academicYearBucket,
      authorName: validated.authorName,
      editionOrTerm: validated.editionOrTerm,
      visibility: validated.visibility,
      integrityAccepted: true,
      availabilityStatus: validated.availabilityStatus,
      moderationStatus: 'published',
      ...(validated.format === 'physical'
        ? {
            condition: validated.condition,
            lendingDurationDays: validated.lendingDurationDays,
            availableImmediately: validated.availableImmediately,
            ...(coverImageMeta ? { coverImage: coverImageMeta } : {}),
          }
        : {
            accessPermission: validated.accessPermission,
            documentFile: documentFileMeta,
          }),
    }

    const created = await createRecord(resourcePayload)
    if (typeof created?.populate === 'function') {
      await created.populate('ownerId', OWNER_PUBLIC_PROJECTION)
    }

    return formatPublicResource(created)
  } catch (error) {
    // Roll back only files newly stored during this failed request.
    await Promise.all(
      storedKeysToRollback.map(({ storageKey, expectedPrefix }) =>
        deleteStoredFile(storageKey, { expectedPrefix, storageRoot }).catch(
          () => {},
        ),
      ),
    )

    if (error?.name === 'ValidationError') {
      throw new HttpValidationError('Invalid resource payload.', {
        statusCode: 400,
        code: 'MONGOOSE_VALIDATION_ERROR',
      })
    }

    throw error
  } finally {
    if (typeof uploadedFiles.cleanup === 'function') {
      await uploadedFiles.cleanup().catch(() => {})
    }
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export async function discoverResources({ query, user }) {
  const filters = validateDiscoverQuery(query)

  const andClauses = [
    { moderationStatus: 'published' },
    buildVisibilityFilterForUser(user),
  ]

  if (filters.format) {
    andClauses.push({ format: filters.format })
  }
  if (filters.department) {
    andClauses.push({ department: filters.department })
  }
  if (filters.subject) {
    andClauses.push({
      subject: new RegExp(`^${escapeRegex(filters.subject)}$`, 'i'),
    })
  }
  if (filters.academicYearBucket) {
    andClauses.push({ academicYearBucket: filters.academicYearBucket })
  }
  if (filters.resourceType) {
    andClauses.push({ resourceType: filters.resourceType })
  }
  if (filters.availabilityStatus) {
    andClauses.push({ availabilityStatus: filters.availabilityStatus })
  }
  if (filters.search) {
    const searchRegex = new RegExp(escapeRegex(filters.search), 'i')
    andClauses.push({
      $or: [
        { title: searchRegex },
        { description: searchRegex },
        { authorName: searchRegex },
        { courseCode: searchRegex },
        { subject: searchRegex },
      ],
    })
  }

  const mongoFilter = { $and: andClauses }
  const sortOrder = filters.sort === 'oldest' ? 1 : -1
  const skip = (filters.page - 1) * filters.limit

  const [totalItems, docs] = await Promise.all([
    Resource.countDocuments(mongoFilter),
    Resource.find(mongoFilter)
      .sort({ createdAt: sortOrder, _id: sortOrder })
      .skip(skip)
      .limit(filters.limit)
      .populate('ownerId', OWNER_PUBLIC_PROJECTION),
  ])

  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / filters.limit)

  return {
    resources: docs.map(formatPublicResource),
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

async function findAuthorizedPublishedResource(resourceId, user) {
  const validId = validateResourceId(resourceId)
  const resource = await Resource.findById(
    new mongoose.Types.ObjectId(validId),
  ).populate('ownerId', OWNER_PUBLIC_PROJECTION)

  if (!resource || resource.moderationStatus !== 'published') {
    throw new HttpValidationError('Resource not found.', {
      statusCode: 404,
      code: 'RESOURCE_NOT_FOUND',
    })
  }

  const access = canUserAccessPublishedResource(resource, user)
  if (!access.allowed) {
    throw new HttpValidationError(
      'You do not have permission to access this resource.',
      {
        statusCode: 403,
        code: 'RESOURCE_ACCESS_DENIED',
      },
    )
  }

  return resource
}

export async function getPublishedResourceDetail({ resourceId, user }) {
  const resource = await findAuthorizedPublishedResource(resourceId, user)
  return formatPublicResource(resource)
}

export async function getAuthorizedResourceCover({
  resourceId,
  user,
  storageRoot,
}) {
  const resource = await findAuthorizedPublishedResource(resourceId, user)

  if (resource.format !== 'physical' || !resource.coverImage?.storageKey) {
    throw new HttpValidationError('Cover image not found for this resource.', {
      statusCode: 404,
      code: 'COVER_NOT_FOUND',
    })
  }

  const stored = await retrieveStoredFile(resource.coverImage.storageKey, {
    expectedPrefix: 'covers',
    storageRoot,
  })

  return {
    stream: stored.stream,
    sizeBytes: stored.sizeBytes,
    mimeType: resource.coverImage.mimeType || stored.mimeType,
    originalName: resource.coverImage.originalName,
  }
}

export async function getAuthorizedResourceDocument({
  resourceId,
  user,
  downloadRequested = false,
  storageRoot,
}) {
  const resource = await findAuthorizedPublishedResource(resourceId, user)

  if (resource.format !== 'digital' || !resource.documentFile?.storageKey) {
    throw new HttpValidationError(
      'Digital PDF document not found for this resource.',
      {
        statusCode: 404,
        code: 'DOCUMENT_NOT_FOUND',
      },
    )
  }

  if (resource.accessPermission === 'view-only' && downloadRequested) {
    throw new HttpValidationError(
      'Downloads are disabled for view-only resources.',
      {
        statusCode: 403,
        code: 'DOWNLOAD_DISABLED',
      },
    )
  }

  const stored = await retrieveStoredFile(resource.documentFile.storageKey, {
    expectedPrefix: 'documents',
    storageRoot,
  })

  return {
    stream: stored.stream,
    sizeBytes: stored.sizeBytes,
    mimeType: 'application/pdf',
    originalName: resource.documentFile.originalName,
    disposition:
      resource.accessPermission === 'downloadable' && downloadRequested
        ? 'attachment'
        : 'inline',
  }
}
