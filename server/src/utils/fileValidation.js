import fs from 'node:fs/promises'
import path from 'node:path'
import {
  COVER_IMAGE_MIME_TYPES,
  DOCUMENT_MIME_TYPES,
  MAX_COVER_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
} from '../models/Resource.js'

export const UPLOAD_KINDS = {
  COVER: 'cover',
  DOCUMENT: 'document',
}

export const UPLOAD_RULES = {
  [UPLOAD_KINDS.COVER]: {
    fieldName: 'coverImage',
    prefix: 'covers',
    maxBytes: MAX_COVER_IMAGE_BYTES,
    allowedMimeTypes: COVER_IMAGE_MIME_TYPES,
    extToMime: {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    },
    allowedExtensions: ['.jpg', '.jpeg', '.png', '.webp'],
  },
  [UPLOAD_KINDS.DOCUMENT]: {
    fieldName: 'document',
    prefix: 'documents',
    maxBytes: MAX_DOCUMENT_BYTES,
    allowedMimeTypes: DOCUMENT_MIME_TYPES,
    extToMime: {
      '.pdf': 'application/pdf',
    },
    allowedExtensions: ['.pdf'],
  },
}

const SAFE_STORAGE_KEY_FORMAT =
  /^(covers|documents)\/[a-zA-Z0-9][a-zA-Z0-9_-]{7,127}\.(jpg|jpeg|png|webp|pdf)$/

export class FileValidationError extends Error {
  constructor(message, { statusCode = 400, code = 'INVALID_FILE' } = {}) {
    super(message)
    this.name = 'FileValidationError'
    this.statusCode = statusCode
    this.code = code
  }
}

export function hasSuspiciousFilename(filename) {
  if (typeof filename !== 'string') return true
  const trimmed = filename.trim()
  if (!trimmed || trimmed.length > 255) return true
  if (trimmed.includes('\0') || /[\x00-\x1f\x7f]/.test(trimmed)) return true
  if (trimmed.includes('..') || trimmed.includes('/') || trimmed.includes('\\')) {
    return true
  }
  if (/^[a-zA-Z]:/.test(trimmed)) return true
  if (trimmed.startsWith('.')) return true
  return false
}

export function sanitizeOriginalFilename(filename) {
  const base = path.basename(String(filename || 'upload')).trim()
  const cleaned = base
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, '_')
    .slice(0, 255)
  return cleaned || 'upload'
}

export function isSafeStorageKey(storageKey, expectedPrefix = null) {
  if (typeof storageKey !== 'string') return false
  if (
    storageKey.includes('\0') ||
    storageKey.includes('\\') ||
    storageKey.includes('..') ||
    storageKey.includes(':') ||
    storageKey.startsWith('/')
  ) {
    return false
  }

  const match = SAFE_STORAGE_KEY_FORMAT.exec(storageKey)
  if (!match) return false

  if (expectedPrefix && match[1] !== expectedPrefix) {
    return false
  }

  return true
}

export function getExtensionFromMime(mimeType) {
  if (mimeType === 'image/jpeg') return '.jpg'
  if (mimeType === 'image/png') return '.png'
  if (mimeType === 'image/webp') return '.webp'
  if (mimeType === 'application/pdf') return '.pdf'
  return ''
}

export function validateUploadPreliminary({
  kind,
  originalName,
  mimeType,
  sizeBytes,
}) {
  const rules = UPLOAD_RULES[kind]
  if (!rules) {
    throw new FileValidationError('Unsupported upload purpose.', {
      statusCode: 400,
      code: 'UNSUPPORTED_UPLOAD_KIND',
    })
  }

  if (hasSuspiciousFilename(originalName)) {
    throw new FileValidationError(
      'Invalid or suspicious filename. Path segments and control characters are not allowed.',
      { statusCode: 400, code: 'SUSPICIOUS_FILENAME' },
    )
  }

  const ext = path.extname(originalName.trim()).toLowerCase()
  if (!rules.allowedExtensions.includes(ext)) {
    throw new FileValidationError(
      `Unsupported file extension "${ext || 'none'}". Allowed: ${rules.allowedExtensions.join(', ')}.`,
      { statusCode: 400, code: 'UNSUPPORTED_EXTENSION' },
    )
  }

  const normalizedMime = String(mimeType || '').trim().toLowerCase()
  if (!rules.allowedMimeTypes.includes(normalizedMime)) {
    throw new FileValidationError(
      `Unsupported MIME type "${normalizedMime || 'unknown'}". Allowed: ${rules.allowedMimeTypes.join(', ')}.`,
      { statusCode: 400, code: 'UNSUPPORTED_MIME_TYPE' },
    )
  }

  const expectedMimeForExt = rules.extToMime[ext]
  if (expectedMimeForExt !== normalizedMime) {
    throw new FileValidationError(
      `File extension "${ext}" does not match declared MIME type "${normalizedMime}".`,
      { statusCode: 400, code: 'EXTENSION_MIME_MISMATCH' },
    )
  }

  if (typeof sizeBytes === 'number') {
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new FileValidationError('Uploaded file cannot be empty.', {
        statusCode: 400,
        code: 'EMPTY_FILE',
      })
    }

    if (sizeBytes > rules.maxBytes) {
      const limitMb = Math.round(rules.maxBytes / (1024 * 1024))
      throw new FileValidationError(
        `File exceeds the maximum allowed size of ${limitMb} MB.`,
        { statusCode: 413, code: 'FILE_TOO_LARGE' },
      )
    }
  }

  return {
    ext,
    mimeType: normalizedMime,
    rules,
  }
}

export function detectMagicSignature(headerBuffer) {
  if (!Buffer.isBuffer(headerBuffer) || headerBuffer.length === 0) {
    return null
  }

  // JPEG: FF D8 FF
  if (
    headerBuffer.length >= 3 &&
    headerBuffer[0] === 0xff &&
    headerBuffer[1] === 0xd8 &&
    headerBuffer[2] === 0xff
  ) {
    return {
      mimeType: 'image/jpeg',
      canonicalExt: '.jpg',
      acceptedExtensions: ['.jpg', '.jpeg'],
    }
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    headerBuffer.length >= 8 &&
    headerBuffer[0] === 0x89 &&
    headerBuffer[1] === 0x50 &&
    headerBuffer[2] === 0x4e &&
    headerBuffer[3] === 0x47 &&
    headerBuffer[4] === 0x0d &&
    headerBuffer[5] === 0x0a &&
    headerBuffer[6] === 0x1a &&
    headerBuffer[7] === 0x0a
  ) {
    return {
      mimeType: 'image/png',
      canonicalExt: '.png',
      acceptedExtensions: ['.png'],
    }
  }

  // WEBP: "RIFF" <4 bytes size> "WEBP"
  if (
    headerBuffer.length >= 12 &&
    headerBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    headerBuffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return {
      mimeType: 'image/webp',
      canonicalExt: '.webp',
      acceptedExtensions: ['.webp'],
    }
  }

  // PDF: "%PDF-<version>" at offset 0 (or immediately after UTF-8 BOM EF BB BF)
  let pdfSlice = headerBuffer
  if (
    headerBuffer.length >= 3 &&
    headerBuffer[0] === 0xef &&
    headerBuffer[1] === 0xbb &&
    headerBuffer[2] === 0xbf
  ) {
    pdfSlice = headerBuffer.subarray(3)
  }

  if (pdfSlice.length >= 7) {
    const prefix = pdfSlice.subarray(0, 8).toString('ascii')
    if (/^%PDF-\d/.test(prefix)) {
      return {
        mimeType: 'application/pdf',
        canonicalExt: '.pdf',
        acceptedExtensions: ['.pdf'],
      }
    }
  }

  return null
}

export async function readFileHeader(filePath, byteCount = 32) {
  const handle = await fs.open(filePath, 'r')
  try {
    const buffer = Buffer.alloc(byteCount)
    const { bytesRead } = await handle.read(buffer, 0, byteCount, 0)
    return buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
}

export async function validateTempUpload({
  kind,
  filePath,
  originalName,
  mimeType,
}) {
  const stat = await fs.stat(filePath)
  const actualSizeBytes = stat.size

  const prelim = validateUploadPreliminary({
    kind,
    originalName,
    mimeType,
    sizeBytes: actualSizeBytes,
  })

  const header = await readFileHeader(filePath, 32)
  const detected = detectMagicSignature(header)

  if (!detected) {
    throw new FileValidationError(
      'Malformed or unrecognized file contents. Magic-byte signature verification failed.',
      { statusCode: 400, code: 'INVALID_FILE_SIGNATURE' },
    )
  }

  if (!prelim.rules.allowedMimeTypes.includes(detected.mimeType)) {
    throw new FileValidationError(
      `File content signature (${detected.mimeType}) is not allowed for this upload.`,
      { statusCode: 400, code: 'DISALLOWED_FILE_CONTENT' },
    )
  }

  if (
    detected.mimeType !== prelim.mimeType ||
    !detected.acceptedExtensions.includes(prelim.ext)
  ) {
    throw new FileValidationError(
      `File content mismatch: file header indicates ${detected.mimeType}, not ${prelim.mimeType} (${prelim.ext}).`,
      { statusCode: 400, code: 'FILE_CONTENT_MISMATCH' },
    )
  }

  return {
    kind,
    originalName: sanitizeOriginalFilename(originalName),
    mimeType: detected.mimeType,
    canonicalExt: detected.canonicalExt,
    sizeBytes: actualSizeBytes,
  }
}
