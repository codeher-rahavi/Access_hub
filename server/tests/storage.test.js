import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import express from 'express'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'
import { getStorageDirectories } from '../src/config/storage.js'
import { errorMiddleware } from '../src/middleware/errorMiddleware.js'
import {
  createCoverUploadMiddleware,
  createDocumentUploadMiddleware,
} from '../src/middleware/uploadMiddleware.js'
import Resource from '../src/models/Resource.js'
import User from '../src/models/User.js'
import {
  calculateFileSha256,
  deleteStoredFile,
  ensureStorageDirectories,
  retrieveStoredFile,
  storeValidatedCover,
  storeValidatedDocument,
  storedFileExists,
  verifyStoredFileSha256,
} from '../src/services/storageService.js'
import {
  MAX_COVER_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
} from '../src/models/Resource.js'
import { isSafeStorageKey } from '../src/utils/fileValidation.js'
import { hashPassword } from '../src/utils/passwordUtils.js'

const JPEG_FIXTURE = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff,
  0xd9,
])
const PNG_FIXTURE = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52,
])
const WEBP_FIXTURE = Buffer.from([
  0x52, 0x49, 0x46, 0x46, 0x1a, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56,
  0x50, 0x38, 0x20,
])
const PDF_FIXTURE = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n',
  'ascii',
)

let isolatedRoot
let dirs
let uploadServer
let uploadBaseUrl
let appServer
let appBaseUrl
let testUser

async function streamToBuffer(readable) {
  const chunks = []
  for await (const chunk of readable) {
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

async function postSingleFile(url, { fieldName, filename, mimeType, buffer }) {
  const form = new FormData()
  if (buffer !== undefined) {
    const blob = new Blob([buffer], { type: mimeType })
    form.append(fieldName, blob, filename)
  }

  const response = await fetch(url, {
    method: 'POST',
    body: form,
  })
  const json = await response.json()
  return { status: response.status, json }
}

before(async () => {
  assert.equal(process.env.NODE_ENV, 'test', 'A3 tests must run with NODE_ENV=test')
  isolatedRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'accesshub-a3-storage-'))
  dirs = await ensureStorageDirectories(isolatedRoot)

  // Dedicated Express test harness mounting only A3 upload middlewares
  const testApp = express()
  testApp.post(
    '/upload/cover',
    createCoverUploadMiddleware({ required: true, storageRoot: isolatedRoot }),
    async (req, res, next) => {
      try {
        const stored = await storeValidatedCover({
          tempPath: req.validatedUpload.tempPath,
          originalName: req.validatedUpload.originalName,
          mimeType: req.validatedUpload.mimeType,
          storageRoot: isolatedRoot,
        })
        res.status(201).json({ success: true, file: stored })
      } catch (err) {
        next(err)
      }
    },
  )
  testApp.post(
    '/upload/document',
    createDocumentUploadMiddleware({ required: true, storageRoot: isolatedRoot }),
    async (req, res, next) => {
      try {
        const stored = await storeValidatedDocument({
          tempPath: req.validatedUpload.tempPath,
          originalName: req.validatedUpload.originalName,
          mimeType: req.validatedUpload.mimeType,
          storageRoot: isolatedRoot,
        })
        res.status(201).json({ success: true, file: stored })
      } catch (err) {
        next(err)
      }
    },
  )
  testApp.use(errorMiddleware)

  await new Promise((resolve) => {
    uploadServer = http.createServer(testApp)
    uploadServer.listen(0, '127.0.0.1', () => {
      uploadBaseUrl = `http://127.0.0.1:${uploadServer.address().port}`
      resolve()
    })
  })

  await new Promise((resolve) => {
    appServer = http.createServer(app)
    appServer.listen(0, '127.0.0.1', () => {
      appBaseUrl = `http://127.0.0.1:${appServer.address().port}`
      resolve()
    })
  })

  await connectDB()
  assert.equal(mongoose.connection.name, 'AccessHub_Test')
  testUser = await User.create({
    fullName: 'Storage Test Student',
    email: `storagetest${Date.now().toString().slice(-6)}.cs23@bitsathy.ac.in`,
    passwordHash: await hashPassword('StorageTest123!'),
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })
})

after(async () => {
  if (uploadServer) {
    await new Promise((resolve) => uploadServer.close(resolve))
  }
  if (appServer) {
    await new Promise((resolve) => appServer.close(resolve))
  }
  if (isolatedRoot) {
    await fs.rm(isolatedRoot, { recursive: true, force: true })
  }
  if (mongoose.connection.readyState === 1) {
    if (testUser?._id) {
      await Resource.deleteMany({ ownerId: testUser._id })
      await User.deleteOne({ _id: testUser._id })
    }
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close()
  }
})

describe('AccessHub A3 Secure File Storage Infrastructure', () => {
  test('Test default storage root separation in test mode', () => {
    const prev = process.env.STORAGE_ROOT
    delete process.env.STORAGE_ROOT
    try {
      const testDirs = getStorageDirectories()
      assert.ok(testDirs.root.endsWith(`${path.sep}storage-test`))
    } finally {
      if (prev !== undefined) process.env.STORAGE_ROOT = prev
    }
  })

  test('1, 2, 3, 12, 13, 14: Valid JPEG, PNG, and WEBP uploads, safe key format, retrieval, and deletion', async () => {
    const cases = [
      { name: 'cover.jpg', mime: 'image/jpeg', buf: JPEG_FIXTURE, ext: '.jpg' },
      { name: 'cover.png', mime: 'image/png', buf: PNG_FIXTURE, ext: '.png' },
      { name: 'cover.webp', mime: 'image/webp', buf: WEBP_FIXTURE, ext: '.webp' },
    ]

    for (const c of cases) {
      const res = await postSingleFile(`${uploadBaseUrl}/upload/cover`, {
        fieldName: 'coverImage',
        filename: c.name,
        mimeType: c.mime,
        buffer: c.buf,
      })

      assert.equal(res.status, 201)
      assert.equal(res.json.success, true)
      const { storageKey, originalName, mimeType, sizeBytes } = res.json.file
      assert.equal(mimeType, c.mime)
      assert.equal(originalName, c.name)
      assert.equal(sizeBytes, c.buf.length)
      assert.ok(storageKey.startsWith('covers/'))
      assert.ok(storageKey.endsWith(c.ext))
      assert.equal(path.isAbsolute(storageKey), false)
      assert.equal(isSafeStorageKey(storageKey, 'covers'), true)

      // Exists + retrieval matches fixture bytes
      assert.equal(
        await storedFileExists(storageKey, {
          expectedPrefix: 'covers',
          storageRoot: isolatedRoot,
        }),
        true,
      )
      const retrieved = await retrieveStoredFile(storageKey, {
        expectedPrefix: 'covers',
        storageRoot: isolatedRoot,
      })
      const downloadedBuf = await streamToBuffer(retrieved.stream)
      assert.deepEqual(downloadedBuf, c.buf)

      // Delete stored file safely
      const deleted = await deleteStoredFile(storageKey, {
        expectedPrefix: 'covers',
        storageRoot: isolatedRoot,
      })
      assert.equal(deleted.deleted, true)
      assert.equal(
        await storedFileExists(storageKey, {
          expectedPrefix: 'covers',
          storageRoot: isolatedRoot,
        }),
        false,
      )
    }

    // Temp directory remains empty after processing
    assert.deepEqual(await fs.readdir(dirs.temp), [])
  })

  test('4, 12, 13, 14, 16: Valid PDF upload, SHA-256 calculation & verification, retrieval, deletion, and A2 compatibility', async () => {
    const res = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'CS301_Lecture_Notes.pdf',
      mimeType: 'application/pdf',
      buffer: PDF_FIXTURE,
    })

    assert.equal(res.status, 201)
    const { storageKey, originalName, mimeType, sizeBytes, sha256 } =
      res.json.file

    assert.equal(originalName, 'CS301_Lecture_Notes.pdf')
    assert.equal(mimeType, 'application/pdf')
    assert.equal(sizeBytes, PDF_FIXTURE.length)
    assert.ok(storageKey.startsWith('documents/'))
    assert.ok(storageKey.endsWith('.pdf'))

    const expectedSha = crypto
      .createHash('sha256')
      .update(PDF_FIXTURE)
      .digest('hex')
    assert.equal(sha256, expectedSha)
    assert.equal(
      await verifyStoredFileSha256(storageKey, expectedSha, {
        storageRoot: isolatedRoot,
      }),
      true,
    )

    // Regression check: A2 Resource model accepts UUID-based relative keys with `/`
    const docRecord = await Resource.create({
      ownerId: testUser._id,
      title: 'A2 & A3 Storage Key Compatibility Check',
      description: 'Verifies forward-slash relative storageKey persists cleanly in AccessHub_Test.',
      format: 'digital',
      resourceType: 'Notes',
      department: 'Computer Science',
      subject: 'Algorithms',
      academicYear: '3rd Year',
      authorName: 'Storage Test Student',
      integrityAccepted: true,
      accessPermission: 'downloadable',
      documentFile: res.json.file,
    })
    assert.equal(docRecord.documentFile.storageKey, storageKey)
    assert.equal('storageKey' in docRecord.toJSON().documentFile, false)

    const retrieved = await retrieveStoredFile(storageKey, {
      expectedPrefix: 'documents',
      storageRoot: isolatedRoot,
    })
    assert.deepEqual(await streamToBuffer(retrieved.stream), PDF_FIXTURE)
    const streamedHash = await calculateFileSha256(
      path.join(dirs.documents, path.basename(storageKey)),
    )
    assert.equal(streamedHash, expectedSha)

    await deleteStoredFile(storageKey, {
      expectedPrefix: 'documents',
      storageRoot: isolatedRoot,
    })
    assert.equal(
      await storedFileExists(storageKey, {
        expectedPrefix: 'documents',
        storageRoot: isolatedRoot,
      }),
      false,
    )
  })

  test('5, 6, 7, 8, 9, 15: Rejects bad extension, bad MIME, ext/content mismatch, malformed bytes, and empty files + cleans temp files', async () => {
    // 5. Unsupported extension (.docx / .gif)
    const badDocExt = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'notes.docx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      buffer: PDF_FIXTURE,
    })
    assert.equal(badDocExt.status, 400)

    const badCoverExt = await postSingleFile(`${uploadBaseUrl}/upload/cover`, {
      fieldName: 'coverImage',
      filename: 'cover.gif',
      mimeType: 'image/gif',
      buffer: PNG_FIXTURE,
    })
    assert.equal(badCoverExt.status, 400)

    // 6. Invalid MIME type for .pdf
    const badMime = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'notes.pdf',
      mimeType: 'text/plain',
      buffer: PDF_FIXTURE,
    })
    assert.equal(badMime.status, 400)

    // 7. Extension/content mismatch: PNG bytes uploaded as cover.jpg (image/jpeg)
    const mismatchCover = await postSingleFile(`${uploadBaseUrl}/upload/cover`, {
      fieldName: 'coverImage',
      filename: 'fake.jpg',
      mimeType: 'image/jpeg',
      buffer: PNG_FIXTURE,
    })
    assert.equal(mismatchCover.status, 400)

    // 7b. Extension/content mismatch: JPEG bytes uploaded as fake.pdf (application/pdf)
    const mismatchPdf = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'fake.pdf',
      mimeType: 'application/pdf',
      buffer: JPEG_FIXTURE,
    })
    assert.equal(mismatchPdf.status, 400)

    // 8. Malformed file contents (arbitrary text disguised with PDF mime)
    const malformedPdf = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'malformed.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('not really a pdf at all'),
    })
    assert.equal(malformedPdf.status, 400)

    const malformedCover = await postSingleFile(`${uploadBaseUrl}/upload/cover`, {
      fieldName: 'coverImage',
      filename: 'malformed.png',
      mimeType: 'image/png',
      buffer: Buffer.from('not a png'),
    })
    assert.equal(malformedCover.status, 400)

    // 9. Empty files (0 bytes)
    const emptyCover = await postSingleFile(`${uploadBaseUrl}/upload/cover`, {
      fieldName: 'coverImage',
      filename: 'empty.jpg',
      mimeType: 'image/jpeg',
      buffer: Buffer.alloc(0),
    })
    assert.equal(emptyCover.status, 400)

    const emptyDoc = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'empty.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(0),
    })
    assert.equal(emptyDoc.status, 400)

    // 15. Verify no leftover temp or stored files after all failures
    assert.deepEqual(await fs.readdir(dirs.temp), [])
    assert.deepEqual(await fs.readdir(dirs.covers), [])
    assert.deepEqual(await fs.readdir(dirs.documents), [])
  })

  test('10, 15: Rejects oversized cover (>10 MB) and oversized PDF (>25 MB) + leaves no temp files', async () => {
    const bigCover = Buffer.alloc(MAX_COVER_IMAGE_BYTES + 1024)
    JPEG_FIXTURE.copy(bigCover, 0)
    const bigCoverRes = await postSingleFile(`${uploadBaseUrl}/upload/cover`, {
      fieldName: 'coverImage',
      filename: 'huge.jpg',
      mimeType: 'image/jpeg',
      buffer: bigCover,
    })
    assert.equal(bigCoverRes.status, 413)

    const bigPdf = Buffer.alloc(MAX_DOCUMENT_BYTES + 1024)
    PDF_FIXTURE.copy(bigPdf, 0)
    const bigPdfRes = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'huge.pdf',
      mimeType: 'application/pdf',
      buffer: bigPdf,
    })
    assert.equal(bigPdfRes.status, 413)

    assert.deepEqual(await fs.readdir(dirs.temp), [])
    assert.deepEqual(await fs.readdir(dirs.covers), [])
    assert.deepEqual(await fs.readdir(dirs.documents), [])
  })

  test('11, 12: Rejects path traversal keys and accepts safe keys containing "/"', async () => {
    assert.equal(
      isSafeStorageKey('covers/f47ac10b-58cc-4372-a567-0e02b2c3d479.jpg', 'covers'),
      true,
    )
    assert.equal(
      isSafeStorageKey('documents/f47ac10b-58cc-4372-a567-0e02b2c3d479.pdf', 'documents'),
      true,
    )

    const unsafeKeys = [
      '../covers/f47ac10b-58cc-4372-a567-0e02b2c3d479.jpg',
      'covers/../documents/f47ac10b-58cc-4372-a567-0e02b2c3d479.pdf',
      'covers\\f47ac10b-58cc-4372-a567-0e02b2c3d479.jpg',
      '/covers/f47ac10b-58cc-4372-a567-0e02b2c3d479.jpg',
      'C:\\covers\\f47ac10b-58cc-4372-a567-0e02b2c3d479.jpg',
      'covers/f47ac10b\0.jpg',
      'temp/f47ac10b-58cc-4372-a567-0e02b2c3d479.jpg',
    ]

    for (const badKey of unsafeKeys) {
      assert.equal(isSafeStorageKey(badKey), false)
      await assert.rejects(
        () => retrieveStoredFile(badKey, { storageRoot: isolatedRoot }),
        (err) => err.statusCode === 400,
      )
      await assert.rejects(
        () => deleteStoredFile(badKey, { storageRoot: isolatedRoot }),
        (err) => err.statusCode === 400,
      )
    }

    // Also reject cross-directory access (covers key requested with expectedPrefix: 'documents')
    await assert.rejects(
      () =>
        retrieveStoredFile('covers/f47ac10b-58cc-4372-a567-0e02b2c3d479.jpg', {
          expectedPrefix: 'documents',
          storageRoot: isolatedRoot,
        }),
      (err) => err.statusCode === 400,
    )
  })

  test('17. Private storage files cannot be accessed via Express static routes', async () => {
    const res = await postSingleFile(`${uploadBaseUrl}/upload/document`, {
      fieldName: 'document',
      filename: 'private_notes.pdf',
      mimeType: 'application/pdf',
      buffer: PDF_FIXTURE,
    })
    assert.equal(res.status, 201)
    const { storageKey } = res.json.file

    const probePaths = [
      `/${storageKey}`,
      `/storage/${storageKey}`,
      `/storage-test/${storageKey}`,
      `/uploads/${storageKey}`,
      `/api/${storageKey}`,
    ]

    for (const p of probePaths) {
      const staticProbe = await fetch(`${appBaseUrl}${p}`)
      assert.equal(staticProbe.status, 404, `Expected 404 for ${p}, got ${staticProbe.status}`)
    }

    await deleteStoredFile(storageKey, {
      expectedPrefix: 'documents',
      storageRoot: isolatedRoot,
    })
  })
})
