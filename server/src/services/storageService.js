import crypto from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import { getStorageDirectories } from '../config/storage.js'
import {
  FileValidationError,
  UPLOAD_KINDS,
  getExtensionFromMime,
  isSafeStorageKey,
  validateTempUpload,
} from '../utils/fileValidation.js'

const MIME_BY_EXTENSION = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.pdf': 'application/pdf',
}

export async function ensureStorageDirectories(customRoot) {
  const dirs = getStorageDirectories(customRoot)
  await fsp.mkdir(dirs.root, { recursive: true })
  await fsp.mkdir(dirs.covers, { recursive: true })
  await fsp.mkdir(dirs.documents, { recursive: true })
  await fsp.mkdir(dirs.temp, { recursive: true })
  return dirs
}

export function ensureStorageDirectoriesSync(customRoot) {
  const dirs = getStorageDirectories(customRoot)
  fs.mkdirSync(dirs.root, { recursive: true })
  fs.mkdirSync(dirs.covers, { recursive: true })
  fs.mkdirSync(dirs.documents, { recursive: true })
  fs.mkdirSync(dirs.temp, { recursive: true })
  return dirs
}

export async function resolveSafeStoragePath(
  storageKey,
  { expectedPrefix = null, storageRoot } = {},
) {
  if (!isSafeStorageKey(storageKey, expectedPrefix)) {
    throw new FileValidationError('Invalid storage key.', {
      statusCode: 400,
      code: 'INVALID_STORAGE_KEY',
    })
  }

  const dirs = await ensureStorageDirectories(storageRoot)
  const resolvedRoot = await fsp.realpath(dirs.root)
  const [prefixDir, filename] = storageKey.split('/')
  const expectedParent = path.join(resolvedRoot, prefixDir)
  const resolvedParent = await fsp.realpath(expectedParent)

  if (path.dirname(resolvedParent) !== resolvedRoot) {
    throw new FileValidationError('Unsafe storage directory escape detected.', {
      statusCode: 400,
      code: 'UNSAFE_STORAGE_PATH',
    })
  }

  const targetPath = path.resolve(resolvedParent, filename)
  const relative = path.relative(resolvedParent, targetPath)
  if (
    !relative ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    relative.includes(path.sep) ||
    path.isAbsolute(relative)
  ) {
    throw new FileValidationError('Path traversal outside storage directory.', {
      statusCode: 400,
      code: 'UNSAFE_STORAGE_PATH',
    })
  }

  try {
    const stat = await fsp.lstat(targetPath)
    if (stat.isSymbolicLink()) {
      throw new FileValidationError('Symbolic links are not permitted in storage.', {
        statusCode: 400,
        code: 'SYMLINK_REJECTED',
      })
    }
    const realTarget = await fsp.realpath(targetPath)
    if (path.dirname(realTarget) !== resolvedParent) {
      throw new FileValidationError('Resolved storage path escaped storage root.', {
        statusCode: 400,
        code: 'UNSAFE_STORAGE_PATH',
      })
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      throw error
    }
  }

  return {
    dirs,
    targetPath,
    prefixDir,
    filename,
  }
}

export function calculateFileSha256(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256')
    const stream = fs.createReadStream(filePath)
    stream.on('data', (chunk) => hash.update(chunk))
    stream.on('error', reject)
    stream.on('end', () => resolve(hash.digest('hex')))
  })
}

async function moveFileSafely(sourcePath, destinationPath) {
  try {
    await fsp.rename(sourcePath, destinationPath)
  } catch (error) {
    if (error?.code !== 'EXDEV') {
      throw error
    }

    await new Promise((resolve, reject) => {
      const readStream = fs.createReadStream(sourcePath)
      const writeStream = fs.createWriteStream(destinationPath, { flags: 'wx' })
      readStream.on('error', reject)
      writeStream.on('error', reject)
      writeStream.on('finish', resolve)
      readStream.pipe(writeStream)
    })

    await fsp.unlink(sourcePath).catch(() => {})
  }
}

export async function removeTempFile(tempPath, { storageRoot } = {}) {
  if (!tempPath || typeof tempPath !== 'string') {
    return false
  }

  try {
    const dirs = getStorageDirectories(storageRoot)
    const resolvedTempDir = path.resolve(dirs.temp)
    const resolvedTarget = path.resolve(tempPath)
    const rel = path.relative(resolvedTempDir, resolvedTarget)

    if (
      !rel ||
      rel.startsWith('..') ||
      path.isAbsolute(rel)
    ) {
      return false
    }

    await fsp.unlink(resolvedTarget)
    return true
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return false
    }
    return false
  }
}

export async function storeValidatedCover({
  tempPath,
  originalName,
  mimeType,
  storageRoot,
}) {
  try {
    const validated = await validateTempUpload({
      kind: UPLOAD_KINDS.COVER,
      filePath: tempPath,
      originalName,
      mimeType,
    })

    const ext = getExtensionFromMime(validated.mimeType) || validated.canonicalExt
    const storageKey = `covers/${crypto.randomUUID()}${ext}`
    const { targetPath } = await resolveSafeStoragePath(storageKey, {
      expectedPrefix: 'covers',
      storageRoot,
    })

    await moveFileSafely(tempPath, targetPath)

    return {
      storageKey,
      originalName: validated.originalName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
    }
  } catch (error) {
    await removeTempFile(tempPath, { storageRoot })
    throw error
  }
}

export async function storeValidatedDocument({
  tempPath,
  originalName,
  mimeType,
  storageRoot,
}) {
  try {
    const validated = await validateTempUpload({
      kind: UPLOAD_KINDS.DOCUMENT,
      filePath: tempPath,
      originalName,
      mimeType,
    })

    const sha256 = await calculateFileSha256(tempPath)
    const storageKey = `documents/${crypto.randomUUID()}.pdf`
    const { targetPath } = await resolveSafeStoragePath(storageKey, {
      expectedPrefix: 'documents',
      storageRoot,
    })

    await moveFileSafely(tempPath, targetPath)

    return {
      storageKey,
      originalName: validated.originalName,
      mimeType: validated.mimeType,
      sizeBytes: validated.sizeBytes,
      sha256,
    }
  } catch (error) {
    await removeTempFile(tempPath, { storageRoot })
    throw error
  }
}

export async function storedFileExists(
  storageKey,
  { expectedPrefix = null, storageRoot } = {},
) {
  try {
    const { targetPath } = await resolveSafeStoragePath(storageKey, {
      expectedPrefix,
      storageRoot,
    })
    const stat = await fsp.stat(targetPath)
    return stat.isFile()
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return false
    }
    throw error
  }
}

export async function retrieveStoredFile(
  storageKey,
  { expectedPrefix = null, storageRoot } = {},
) {
  const { targetPath, filename } = await resolveSafeStoragePath(storageKey, {
    expectedPrefix,
    storageRoot,
  })

  let stat
  try {
    stat = await fsp.stat(targetPath)
  } catch (error) {
    if (error?.code === 'ENOENT') {
      throw new FileValidationError('Requested file was not found in storage.', {
        statusCode: 404,
        code: 'STORAGE_FILE_NOT_FOUND',
      })
    }
    throw error
  }

  if (!stat.isFile()) {
    throw new FileValidationError('Requested storage entry is not a file.', {
      statusCode: 404,
      code: 'STORAGE_FILE_NOT_FOUND',
    })
  }

  const ext = path.extname(filename).toLowerCase()
  return {
    storageKey,
    sizeBytes: stat.size,
    mimeType: MIME_BY_EXTENSION[ext] || 'application/octet-stream',
    stream: fs.createReadStream(targetPath),
  }
}

export async function verifyStoredFileSha256(
  storageKey,
  expectedSha256,
  { expectedPrefix = 'documents', storageRoot } = {},
) {
  if (typeof expectedSha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(expectedSha256)) {
    return false
  }

  const { targetPath } = await resolveSafeStoragePath(storageKey, {
    expectedPrefix,
    storageRoot,
  })

  const actualSha256 = await calculateFileSha256(targetPath)
  const expectedBuf = Buffer.from(expectedSha256.toLowerCase(), 'hex')
  const actualBuf = Buffer.from(actualSha256, 'hex')

  if (expectedBuf.length !== actualBuf.length) {
    return false
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf)
}

export async function deleteStoredFile(
  storageKey,
  { expectedPrefix = null, storageRoot } = {},
) {
  const { targetPath } = await resolveSafeStoragePath(storageKey, {
    expectedPrefix,
    storageRoot,
  })

  try {
    await fsp.unlink(targetPath)
    return { deleted: true, storageKey }
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return { deleted: false, storageKey }
    }
    throw error
  }
}
