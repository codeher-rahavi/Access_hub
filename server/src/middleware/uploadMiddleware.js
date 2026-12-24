import crypto from 'node:crypto'
import multer from 'multer'
import { MAX_DOCUMENT_BYTES } from '../models/Resource.js'
import {
  FileValidationError,
  UPLOAD_KINDS,
  UPLOAD_RULES,
  validateTempUpload,
  validateUploadPreliminary,
} from '../utils/fileValidation.js'
import {
  ensureStorageDirectoriesSync,
  removeTempFile,
} from '../services/storageService.js'

const UNSUPPORTED_TYPE_CODES = new Set([
  'UNSUPPORTED_EXTENSION',
  'UNSUPPORTED_MIME_TYPE',
  'EXTENSION_MIME_MISMATCH',
  'INVALID_FILE_SIGNATURE',
  'DISALLOWED_FILE_CONTENT',
  'FILE_CONTENT_MISMATCH',
])

function withUnsupportedStatus(err, unsupportedTypeStatus) {
  if (
    err instanceof FileValidationError &&
    unsupportedTypeStatus &&
    UNSUPPORTED_TYPE_CODES.has(err.code)
  ) {
    return new FileValidationError(err.message, {
      statusCode: unsupportedTypeStatus,
      code: err.code,
    })
  }
  return err
}

function getKindForFieldname(fieldname) {
  if (fieldname === UPLOAD_RULES[UPLOAD_KINDS.COVER].fieldName) {
    return UPLOAD_KINDS.COVER
  }
  if (fieldname === UPLOAD_RULES[UPLOAD_KINDS.DOCUMENT].fieldName) {
    return UPLOAD_KINDS.DOCUMENT
  }
  return null
}

function createMulterInstance(kind, { storageRoot } = {}) {
  const rules = UPLOAD_RULES[kind]
  if (!rules) {
    throw new FileValidationError('Unsupported upload purpose.')
  }

  const storage = multer.diskStorage({
    destination(_req, _file, cb) {
      try {
        const dirs = ensureStorageDirectoriesSync(storageRoot)
        cb(null, dirs.temp)
      } catch (error) {
        cb(error)
      }
    },
    filename(_req, _file, cb) {
      cb(null, `${crypto.randomUUID()}.tmp`)
    },
  })

  return multer({
    storage,
    limits: {
      fileSize: rules.maxBytes,
      files: 1,
    },
    fileFilter(_req, file, cb) {
      try {
        validateUploadPreliminary({
          kind,
          originalName: file.originalname,
          mimeType: file.mimetype,
        })
        cb(null, true)
      } catch (error) {
        cb(error)
      }
    },
  }).single(rules.fieldName)
}

function mapMulterError(err, kind) {
  if (err instanceof FileValidationError) {
    return err
  }

  const rules = UPLOAD_RULES[kind]
  const limitMb = rules ? Math.round(rules.maxBytes / (1024 * 1024)) : 25

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return new FileValidationError(
        `File exceeds the maximum allowed size of ${limitMb} MB.`,
        { statusCode: 413, code: 'FILE_TOO_LARGE' },
      )
    }
    if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
      return new FileValidationError(
        `Unexpected or multiple files received for "${rules?.fieldName || 'file'}".`,
        { statusCode: 400, code: 'INVALID_UPLOAD_FIELD' },
      )
    }
    return new FileValidationError(err.message || 'File upload failed.', {
      statusCode: 400,
      code: err.code || 'UPLOAD_ERROR',
    })
  }

  return err
}

function createPurposeUploadMiddleware(kind, { required = false, storageRoot } = {}) {
  const runMulter = createMulterInstance(kind, { storageRoot })

  return (req, res, next) => {
    runMulter(req, res, async (uploadErr) => {
      const tempPath = req.file?.path

      if (uploadErr) {
        await removeTempFile(tempPath, { storageRoot })
        return next(mapMulterError(uploadErr, kind))
      }

      if (!req.file) {
        if (required) {
          return next(
            new FileValidationError(
              `Missing required "${UPLOAD_RULES[kind].fieldName}" file upload.`,
              { statusCode: 400, code: 'FILE_REQUIRED' },
            ),
          )
        }
        return next()
      }

      // Guarantee temp file cleanup when the response finishes/closes if not moved into permanent storage.
      let tempCleaned = false
      const cleanupTemp = async () => {
        if (tempCleaned) return
        tempCleaned = true
        await removeTempFile(tempPath, { storageRoot })
      }
      res.once('finish', cleanupTemp)
      res.once('close', cleanupTemp)

      try {
        const validated = await validateTempUpload({
          kind,
          filePath: tempPath,
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
        })

        req.validatedUpload = {
          ...validated,
          tempPath,
          cleanup: cleanupTemp,
        }
        return next()
      } catch (validationError) {
        await cleanupTemp()
        return next(validationError)
      }
    })
  }
}

export function createCoverUploadMiddleware(options = {}) {
  return createPurposeUploadMiddleware(UPLOAD_KINDS.COVER, options)
}

export function createDocumentUploadMiddleware(options = {}) {
  return createPurposeUploadMiddleware(UPLOAD_KINDS.DOCUMENT, options)
}

/**
 * Combined multipart upload middleware for resource creation.
 * Supports optional `coverImage` (physical) and `document` (digital PDF).
 */
export function createResourceUploadMiddleware({
  storageRoot,
  unsupportedTypeStatus = 415,
} = {}) {
  const storage = multer.diskStorage({
    destination(_req, _file, cb) {
      try {
        const dirs = ensureStorageDirectoriesSync(storageRoot)
        cb(null, dirs.temp)
      } catch (error) {
        cb(error)
      }
    },
    filename(_req, _file, cb) {
      cb(null, `${crypto.randomUUID()}.tmp`)
    },
  })

  const runMulterFields = multer({
    storage,
    limits: {
      fileSize: MAX_DOCUMENT_BYTES,
      files: 2,
    },
    fileFilter(_req, file, cb) {
      try {
        const kind = getKindForFieldname(file.fieldname)
        if (!kind) {
          return cb(
            new FileValidationError(
              `Unexpected upload field "${file.fieldname}".`,
              { statusCode: 400, code: 'INVALID_UPLOAD_FIELD' },
            ),
          )
        }
        validateUploadPreliminary({
          kind,
          originalName: file.originalname,
          mimeType: file.mimetype,
        })
        return cb(null, true)
      } catch (error) {
        return cb(withUnsupportedStatus(error, unsupportedTypeStatus))
      }
    },
  }).fields([
    { name: UPLOAD_RULES[UPLOAD_KINDS.COVER].fieldName, maxCount: 1 },
    { name: UPLOAD_RULES[UPLOAD_KINDS.DOCUMENT].fieldName, maxCount: 1 },
  ])

  return (req, res, next) => {
    runMulterFields(req, res, async (uploadErr) => {
      const filesMap = req.files || {}
      const coverFile = filesMap.coverImage?.[0] || null
      const documentFile = filesMap.document?.[0] || null
      const allTempPaths = [coverFile?.path, documentFile?.path].filter(Boolean)

      const cleanupAllTemp = async () => {
        await Promise.all(
          allTempPaths.map((tempPath) => removeTempFile(tempPath, { storageRoot })),
        )
      }

      if (uploadErr) {
        await cleanupAllTemp()
        if (uploadErr instanceof FileValidationError) {
          return next(withUnsupportedStatus(uploadErr, unsupportedTypeStatus))
        }
        return next(mapMulterError(uploadErr, UPLOAD_KINDS.DOCUMENT))
      }

      let cleaned = false
      const cleanupOnce = async () => {
        if (cleaned) return
        cleaned = true
        await cleanupAllTemp()
      }
      res.once('finish', cleanupOnce)
      res.once('close', cleanupOnce)

      try {
        const validatedFiles = {
          coverImage: null,
          document: null,
          cleanup: cleanupOnce,
        }

        if (coverFile) {
          const validatedCover = await validateTempUpload({
            kind: UPLOAD_KINDS.COVER,
            filePath: coverFile.path,
            originalName: coverFile.originalname,
            mimeType: coverFile.mimetype,
          })
          validatedFiles.coverImage = {
            ...validatedCover,
            tempPath: coverFile.path,
          }
        }

        if (documentFile) {
          const validatedDoc = await validateTempUpload({
            kind: UPLOAD_KINDS.DOCUMENT,
            filePath: documentFile.path,
            originalName: documentFile.originalname,
            mimeType: documentFile.mimetype,
          })
          validatedFiles.document = {
            ...validatedDoc,
            tempPath: documentFile.path,
          }
        }

        req.validatedResourceFiles = validatedFiles
        return next()
      } catch (validationError) {
        await cleanupOnce()
        return next(withUnsupportedStatus(validationError, unsupportedTypeStatus))
      }
    })
  }
}
