import { API_BASE_URL } from './authService'

export const RESOURCE_DEPARTMENTS = [
  'Computer Science',
  'Mathematics',
  'Biology & Chemistry',
  'Economics',
  'Physics & Engineering',
  'Engineering',
  'Humanities',
]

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

export const VISIBILITY_OPTIONS = [
  { value: 'campus', label: 'Campus-wide (bitsathy.ac.in)' },
  { value: 'department', label: 'Department only' },
  { value: 'course', label: 'Course-specific (enrolled peers)' },
]

export const PHYSICAL_CONDITIONS = [
  'Excellent / Near-Mint',
  'Good (Light notes)',
  'Fair (Visible wear)',
]

export const LENDING_DURATIONS = [7, 14, 21]

export const AVAILABILITY_STATUSES = [
  { value: 'available', label: 'Available now' },
  { value: 'due_soon', label: 'Due soon' },
  { value: 'borrowed', label: 'Currently borrowed' },
  { value: 'unavailable', label: 'Unavailable' },
]

export const DIGITAL_PERMISSIONS = [
  {
    value: 'downloadable',
    title: 'Downloadable',
    label: 'Downloadable (PDF + AI Tutor Q&A)',
    desc: 'Verified students can download and read offline.',
  },
  {
    value: 'view-only',
    title: 'View-only',
    label: 'View-only (In-browser reader)',
    desc: 'Read in-browser only; server download endpoint is disabled.',
  },
]

export const MAX_COVER_IMAGE_BYTES = 10 * 1024 * 1024
export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024

export const ALLOWED_COVER_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

export function formatFileSize(sizeBytes) {
  if (typeof sizeBytes !== 'number' || Number.isNaN(sizeBytes) || sizeBytes <= 0) {
    return '0 KB'
  }
  if (sizeBytes >= 1024 * 1024) {
    return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`
  }
  return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`
}

export function getUserInitials(fullName) {
  if (typeof fullName !== 'string' || !fullName.trim()) return 'ST'
  const parts = fullName.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function formatAvailabilityBadge(status) {
  switch (status) {
    case 'available':
      return { label: 'Available Now', tone: 'success' }
    case 'due_soon':
      return { label: 'Due Soon', tone: 'warning' }
    case 'borrowed':
      return { label: 'Borrowed', tone: 'warning' }
    case 'unavailable':
      return { label: 'Unavailable', tone: 'neutral' }
    default:
      return { label: status || 'Unknown', tone: 'neutral' }
  }
}

export function getResourceTypeIcon(resource) {
  if (resource?.format === 'digital') return 'picture_as_pdf'
  if (String(resource?.resourceType || '').toLowerCase().includes('note')) {
    return 'edit_note'
  }
  if (String(resource?.resourceType || '').toLowerCase().includes('lab')) {
    return 'science'
  }
  return 'menu_book'
}

export function validateCoverImageFile(file) {
  if (!file) {
    return { valid: false, message: 'No cover image file selected.' }
  }
  if (file.size <= 0) {
    return { valid: false, message: `"${file.name}" is empty.` }
  }
  const hasAllowedExt = /\.(jpe?g|png|webp)$/i.test(file.name || '')
  const hasAllowedMime =
    !file.type || ALLOWED_COVER_MIME_TYPES.includes(file.type.toLowerCase())

  if (!hasAllowedExt || !hasAllowedMime) {
    return {
      valid: false,
      message: `Unsupported file format (${file.name}). Please upload a JPG, JPEG, PNG, or WEBP image.`,
    }
  }
  if (file.size > MAX_COVER_IMAGE_BYTES) {
    return {
      valid: false,
      message: `File "${file.name}" (${formatFileSize(file.size)}) exceeds the 10 MB cover image limit.`,
    }
  }
  return { valid: true, message: '' }
}

export function validatePdfDocumentFile(file) {
  if (!file) {
    return { valid: false, message: 'Please attach a PDF document before publishing.' }
  }
  if (file.size <= 0) {
    return { valid: false, message: `"${file.name}" is empty.` }
  }
  const hasPdfExt = /\.pdf$/i.test(file.name || '')
  const normalizedMime = (file.type || '').toLowerCase()
  const hasPdfMime = !normalizedMime || normalizedMime === 'application/pdf'

  if (!hasPdfExt || !hasPdfMime) {
    return {
      valid: false,
      message: `"${file.name}" is not a valid PDF. Only .pdf documents are supported.`,
    }
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    return {
      valid: false,
      message: `"${file.name}" (${formatFileSize(file.size)}) exceeds the 25 MB limit.`,
    }
  }
  return { valid: true, message: '' }
}

export function validateResourceFormFields(format, fields) {
  const errors = {}
  const title = (fields.title || '').trim()
  const description = (fields.description || '').trim()
  const subject = (fields.subject || '').trim()
  const authorName = (fields.authorName || '').trim()
  const courseCode = (fields.courseCode || '').trim()
  const editionOrTerm = (fields.editionOrTerm || '').trim()

  if (!title) {
    errors.title = 'Enter a resource title.'
  } else if (title.length < 3 || title.length > 180) {
    errors.title = 'Resource title must be between 3 and 180 characters.'
  }

  if (!description) {
    errors.description = 'Add a clear description so peers know what is inside.'
  } else if (description.length < 10 || description.length > 2000) {
    errors.description = 'Description must be between 10 and 2000 characters.'
  }

  if (!fields.department || !RESOURCE_DEPARTMENTS.includes(fields.department)) {
    errors.department = 'Choose a department.'
  }

  if (!subject) {
    errors.subject = 'Enter the course subject or topic area.'
  } else if (subject.length < 2 || subject.length > 120) {
    errors.subject = 'Subject must be between 2 and 120 characters.'
  }

  if (!authorName) {
    errors.authorName = 'Specify the author, contributor, or instructor.'
  } else if (authorName.length < 2 || authorName.length > 120) {
    errors.authorName = 'Author name must be between 2 and 120 characters.'
  }

  if (courseCode.length > 30) {
    errors.courseCode = 'Course code must be 30 characters or fewer.'
  }

  if (editionOrTerm.length > 80) {
    errors.editionOrTerm = 'Edition or term must be 80 characters or fewer.'
  }

  if (!fields.academicYear || !ACADEMIC_YEARS.includes(fields.academicYear)) {
    errors.academicYear = 'Select an academic year.'
  }

  if (fields.integrityAccepted !== true) {
    errors.integrityAccepted =
      'Please confirm the academic integrity statement before publishing.'
  }

  if (format === 'physical') {
    if (!PHYSICAL_RESOURCE_TYPES.includes(fields.resourceType)) {
      errors.resourceType = 'Choose a valid physical resource type.'
    }
    if (!PHYSICAL_CONDITIONS.includes(fields.condition)) {
      errors.condition = 'Select the physical condition.'
    }
    const parsedDuration = Number.parseInt(String(fields.lendingDurationDays), 10)
    if (!LENDING_DURATIONS.includes(parsedDuration)) {
      errors.lendingDurationDays = 'Select a valid lending duration (7, 14, or 21 days).'
    }
  } else if (format === 'digital') {
    if (!DIGITAL_RESOURCE_TYPES.includes(fields.resourceType)) {
      errors.resourceType = 'Choose a valid digital resource type.'
    }
    if (!['downloadable', 'view-only'].includes(fields.accessPermission)) {
      errors.accessPermission = 'Choose a valid access permission.'
    }
  }

  return errors
}

function appendCommonFormData(formData, format, payload) {
  formData.append('format', format)
  formData.append('title', (payload.title || '').trim())
  formData.append('description', (payload.description || '').trim())
  formData.append('resourceType', payload.resourceType)
  formData.append('department', payload.department)
  formData.append('subject', (payload.subject || '').trim())
  if (payload.courseCode && payload.courseCode.trim()) {
    formData.append('courseCode', payload.courseCode.trim())
  }
  formData.append('academicYear', payload.academicYear)
  formData.append('authorName', (payload.authorName || '').trim())
  if (payload.editionOrTerm && payload.editionOrTerm.trim()) {
    formData.append('editionOrTerm', payload.editionOrTerm.trim())
  }
  formData.append('visibility', payload.visibility || 'campus')
  formData.append('integrityAccepted', String(Boolean(payload.integrityAccepted)))
}

async function parseJsonSafely(response) {
  try {
    const rawText = await response.text()
    if (!rawText) return null
    return JSON.parse(rawText)
  } catch {
    return null
  }
}

function resolveApiUrl(pathOrUrl) {
  if (/^https?:\/\//i.test(pathOrUrl)) {
    return pathOrUrl
  }
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`
  return `${API_BASE_URL}${normalizedPath}`
}

async function requestAuthenticated(
  pathOrUrl,
  {
    method = 'GET',
    body,
    accessToken,
    refreshSession,
    signal,
    responseType = 'json',
  } = {},
) {
  async function executeRequest(tokenToUse) {
    const headers = {
      'X-Requested-With': 'AccessHub',
    }
    if (tokenToUse) {
      headers.Authorization = `Bearer ${tokenToUse}`
    }
    if (body !== undefined && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json'
    }

    return fetch(resolveApiUrl(pathOrUrl), {
      method,
      headers,
      credentials: 'include',
      signal,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    })
  }

  let response
  try {
    response = await executeRequest(accessToken)
    if (response.status === 401 && typeof refreshSession === 'function' && !signal?.aborted) {
      const refreshed = await refreshSession()
      if (refreshed?.ok && refreshed.accessToken) {
        response = await executeRequest(refreshed.accessToken)
      }
    }
  } catch (error) {
    if (error?.name === 'AbortError') {
      return {
        ok: false,
        aborted: true,
        status: 0,
        networkError: false,
        unauthorized: false,
        code: 'ABORTED',
        message: 'Request cancelled.',
        errors: {},
        data: null,
      }
    }
    return {
      ok: false,
      aborted: false,
      status: 0,
      networkError: true,
      unauthorized: false,
      code: 'NETWORK_ERROR',
      message:
        'Unable to reach the AccessHub server. Please confirm the backend is running and try again.',
      errors: {},
      data: null,
    }
  }

  if (responseType === 'blob') {
    if (!response.ok) {
      const errData = await parseJsonSafely(response)
      return {
        ok: false,
        aborted: false,
        status: response.status,
        networkError: false,
        unauthorized: response.status === 401,
        code: errData?.code || null,
        message:
          errData?.message ||
          (response.status === 401
            ? 'Your session has expired. Please sign in again.'
            : response.status === 403
              ? 'You do not have permission to access this file.'
              : response.status === 404
                ? 'The requested file is unavailable.'
                : 'Unable to retrieve file from server.'),
        errors: {},
        blob: null,
        mimeType: null,
        contentDisposition: null,
      }
    }

    const blob = await response.blob()
    return {
      ok: true,
      aborted: false,
      status: response.status,
      networkError: false,
      unauthorized: false,
      code: null,
      message: '',
      errors: {},
      blob,
      mimeType: blob.type || response.headers.get('Content-Type') || '',
      contentDisposition: response.headers.get('Content-Disposition') || '',
    }
  }

  const data = await parseJsonSafely(response)
  const ok = response.ok && data?.success !== false

  return {
    ok,
    aborted: false,
    status: response.status,
    networkError: false,
    unauthorized: response.status === 401,
    code: data?.code || null,
    message:
      data?.message ||
      (ok
        ? 'Request completed.'
        : response.status >= 500
          ? 'The server encountered an unexpected error. Please try again later.'
          : 'Request failed. Please review your input and try again.'),
    errors: data?.errors && typeof data.errors === 'object' ? data.errors : {},
    data,
  }
}

export async function createPhysicalResource({
  payload,
  coverFile = null,
  accessToken,
  refreshSession,
  signal,
}) {
  const formData = new FormData()
  appendCommonFormData(formData, 'physical', payload)
  formData.append('condition', payload.condition)
  formData.append(
    'lendingDurationDays',
    String(Number.parseInt(String(payload.lendingDurationDays), 10)),
  )
  formData.append(
    'availableImmediately',
    String(payload.availableImmediately !== false),
  )
  if (coverFile instanceof File) {
    formData.append('coverImage', coverFile, coverFile.name)
  }

  const result = await requestAuthenticated('/api/resources', {
    method: 'POST',
    body: formData,
    accessToken,
    refreshSession,
    signal,
  })

  return {
    ...result,
    ok: result.ok && result.status === 201,
    resource: result.data?.resource || null,
  }
}

export async function createDigitalResource({
  payload,
  documentFile,
  accessToken,
  refreshSession,
  signal,
}) {
  const formData = new FormData()
  appendCommonFormData(formData, 'digital', payload)
  formData.append('accessPermission', payload.accessPermission || 'downloadable')
  if (documentFile instanceof File) {
    formData.append('document', documentFile, documentFile.name)
  }

  const result = await requestAuthenticated('/api/resources', {
    method: 'POST',
    body: formData,
    accessToken,
    refreshSession,
    signal,
  })

  return {
    ...result,
    ok: result.ok && result.status === 201,
    resource: result.data?.resource || null,
  }
}

export async function getResources({
  params = {},
  accessToken,
  refreshSession,
  signal,
} = {}) {
  const searchParams = new URLSearchParams()
  const allowedKeys = [
    'page',
    'limit',
    'format',
    'department',
    'subject',
    'academicYearBucket',
    'resourceType',
    'availabilityStatus',
    'q',
    'sort',
  ]

  for (const key of allowedKeys) {
    const val = params[key]
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      searchParams.set(key, String(val).trim())
    }
  }

  const queryString = searchParams.toString()
  const path = queryString ? `/api/resources?${queryString}` : '/api/resources'

  const result = await requestAuthenticated(path, {
    method: 'GET',
    accessToken,
    refreshSession,
    signal,
  })

  return {
    ...result,
    resources: Array.isArray(result.data?.resources) ? result.data.resources : [],
    pagination: result.data?.pagination || {
      page: 1,
      limit: Number(params.limit) || 12,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPrevPage: false,
    },
  }
}

export async function getResourceById({
  resourceId,
  accessToken,
  refreshSession,
  signal,
}) {
  const result = await requestAuthenticated(
    `/api/resources/${encodeURIComponent(resourceId)}`,
    {
      method: 'GET',
      accessToken,
      refreshSession,
      signal,
    },
  )

  return {
    ...result,
    resource: result.data?.resource || null,
  }
}

export async function getResourceCover({
  resourceId,
  coverUrl,
  accessToken,
  refreshSession,
  signal,
}) {
  const target = coverUrl || `/api/resources/${encodeURIComponent(resourceId)}/cover`
  const result = await requestAuthenticated(target, {
    method: 'GET',
    accessToken,
    refreshSession,
    signal,
    responseType: 'blob',
  })

  return {
    ...result,
    objectUrl: result.ok && result.blob ? URL.createObjectURL(result.blob) : null,
  }
}

export async function getResourceDocument({
  resourceId,
  documentUrl,
  download = false,
  accessToken,
  refreshSession,
  signal,
}) {
  const baseTarget =
    documentUrl || `/api/resources/${encodeURIComponent(resourceId)}/document`
  const separator = baseTarget.includes('?') ? '&' : '?'
  const target = download ? `${baseTarget}${separator}download=true` : baseTarget

  const result = await requestAuthenticated(target, {
    method: 'GET',
    accessToken,
    refreshSession,
    signal,
    responseType: 'blob',
  })

  return {
    ...result,
    objectUrl: result.ok && result.blob ? URL.createObjectURL(result.blob) : null,
  }
}
