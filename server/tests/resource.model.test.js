import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { connectDB } from '../src/config/db.js'
import Resource, {
  MAX_COVER_IMAGE_BYTES,
  MAX_DOCUMENT_BYTES,
  deriveAcademicYearBucket,
} from '../src/models/Resource.js'
import User from '../src/models/User.js'
import { hashPassword } from '../src/utils/passwordUtils.js'

const RUN_ID = `res${Date.now().toString().slice(-6)}`
const OWNER_EMAIL = `resowner${RUN_ID}.cs23@bitsathy.ac.in`
const SAMPLE_SHA256 = 'a'.repeat(64)

let ownerUser
const createdResourceIds = []

function buildValidPhysicalPayload(overrides = {}) {
  return {
    ownerId: ownerUser._id,
    title: 'Introduction to Algorithms (CLRS 4th Edition)',
    description:
      'Near-mint hardcover textbook for CS 301 with clean pages and complexity cheat sheet.',
    format: 'physical',
    resourceType: 'Physical Textbook',
    department: 'Computer Science',
    subject: 'Data Structures & Algorithms',
    courseCode: 'cs 301',
    academicYear: '3rd Year',
    authorName: 'Thomas H. Cormen',
    editionOrTerm: '4th Ed.',
    visibility: 'campus',
    integrityAccepted: true,
    condition: 'Excellent / Near-Mint',
    lendingDurationDays: 14,
    availableImmediately: true,
    coverImage: {
      storageKey: 'covers/1234abcd-5678-90ef.jpg',
      originalName: 'clrs_cover.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 1_250_000,
    },
    ...overrides,
  }
}

function buildValidDigitalPayload(overrides = {}) {
  return {
    ownerId: ownerUser._id,
    title: 'Operating Systems Concurrency & Deadlocks Notes',
    description:
      'Detailed lecture notes covering mutexes, semaphores, priority inversion, and deadlock prevention.',
    format: 'digital',
    resourceType: 'Notes',
    department: 'Computer Science',
    subject: 'Operating Systems',
    courseCode: 'CS 410',
    academicYear: '4th Year',
    authorName: 'Resource Test Student',
    editionOrTerm: 'Fall 2026',
    visibility: 'campus',
    integrityAccepted: true,
    accessPermission: 'downloadable',
    documentFile: {
      storageKey: 'documents/abcd1234-ef56-7890.pdf',
      originalName: 'os_concurrency_notes.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 4_200_000,
      sha256: SAMPLE_SHA256,
    },
    ...overrides,
  }
}

async function expectValidationReject(payload, expectedPaths = []) {
  await assert.rejects(
    async () => Resource.create(payload),
    (err) => {
      assert.equal(err.name, 'ValidationError')
      for (const path of expectedPaths) {
        assert.ok(
          err.errors?.[path],
          `Expected ValidationError for path "${path}", got keys: ${Object.keys(err.errors || {}).join(', ')}`,
        )
      }
      return true
    },
  )
}

before(async () => {
  assert.equal(
    process.env.NODE_ENV,
    'test',
    'Resource model tests must run with NODE_ENV=test',
  )
  await connectDB()
  assert.equal(
    mongoose.connection.name,
    'AccessHub_Test',
    'Resource model tests must connect only to AccessHub_Test',
  )

  ownerUser = await User.create({
    fullName: 'Resource Test Student',
    email: OWNER_EMAIL,
    passwordHash: await hashPassword('ResourceTest123!'),
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })
})

after(async () => {
  if (mongoose.connection.readyState === 1) {
    if (createdResourceIds.length > 0) {
      await Resource.deleteMany({ _id: { $in: createdResourceIds } })
    }
    if (ownerUser?._id) {
      await Resource.deleteMany({ ownerId: ownerUser._id })
      await User.deleteOne({ _id: ownerUser._id })
    }
  }

  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close()
  }
})

describe('AccessHub Resource Mongoose Model Validation & Persistence', () => {
  test('1. Valid physical Resource creation (with optional coverImage and storageKey redaction)', async () => {
    const created = await Resource.create(buildValidPhysicalPayload())
    createdResourceIds.push(created._id)

    assert.equal(created.format, 'physical')
    assert.equal(created.courseCode, 'CS 301')
    assert.equal(created.academicYearBucket, '3rd & 4th Year')
    assert.equal(created.moderationStatus, 'published')
    assert.equal(created.availabilityStatus, 'available')
    assert.equal(created.availableImmediately, true)
    assert.match(created.slug, /^introduction-to-algorithms-clrs-4th-edition-[a-f0-9]{8}$/)
    assert.equal(created.coverImage.storageKey, 'covers/1234abcd-5678-90ef.jpg')

    const serialized = created.toJSON()
    assert.equal('storageKey' in serialized.coverImage, false)
    assert.equal(serialized.coverImage.mimeType, 'image/jpeg')

    // Physical without coverImage and availableImmediately=false defaults availabilityStatus=unavailable
    const withoutCover = await Resource.create(
      buildValidPhysicalPayload({
        coverImage: undefined,
        availableImmediately: false,
        academicYear: '1st Year',
      }),
    )
    createdResourceIds.push(withoutCover._id)
    assert.equal(withoutCover.coverImage, undefined)
    assert.equal(withoutCover.availabilityStatus, 'unavailable')
    assert.equal(withoutCover.academicYearBucket, '1st & 2nd Year')
  })

  test('2. Valid digital PDF Resource creation (with storageKey redaction)', async () => {
    const created = await Resource.create(
      buildValidDigitalPayload({
        academicYear: 'Graduate',
        accessPermission: 'view-only',
      }),
    )
    createdResourceIds.push(created._id)

    assert.equal(created.format, 'digital')
    assert.equal(created.accessPermission, 'view-only')
    assert.equal(created.academicYearBucket, 'Graduate')
    assert.equal(created.moderationStatus, 'published')
    assert.equal(created.availabilityStatus, 'available')
    assert.equal(created.documentFile.mimeType, 'application/pdf')

    const serialized = created.toJSON()
    assert.equal('storageKey' in serialized.documentFile, false)
    assert.equal(serialized.documentFile.sha256, SAMPLE_SHA256)
  })

  test('3. Rejects missing required fields and non-existent ownerId', async () => {
    await expectValidationReject({}, [
      'ownerId',
      'title',
      'description',
      'format',
      'resourceType',
      'department',
      'subject',
      'academicYear',
      'authorName',
      'integrityAccepted',
    ])

    await expectValidationReject(
      buildValidDigitalPayload({
        ownerId: new mongoose.Types.ObjectId(),
      }),
      ['ownerId'],
    )
  })

  test('4. Rejects invalid resource format', async () => {
    await expectValidationReject(
      buildValidPhysicalPayload({ format: 'audio' }),
      ['format'],
    )
  })

  test('5. Rejects invalid resourceType for the selected format', async () => {
    await expectValidationReject(
      buildValidPhysicalPayload({ resourceType: 'Notes' }),
      ['resourceType'],
    )
    await expectValidationReject(
      buildValidDigitalPayload({ resourceType: 'Physical Textbook' }),
      ['resourceType'],
    )
  })

  test('6. Rejects physical resource containing digital-only fields', async () => {
    await expectValidationReject(
      buildValidPhysicalPayload({
        accessPermission: 'downloadable',
        documentFile: {
          storageKey: 'documents/abcd1234-ef56-7890.pdf',
          originalName: 'notes.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          sha256: SAMPLE_SHA256,
        },
      }),
      ['accessPermission', 'documentFile'],
    )
  })

  test('7. Rejects digital resource missing PDF fields or containing physical-only fields', async () => {
    await expectValidationReject(
      buildValidDigitalPayload({
        documentFile: undefined,
        accessPermission: undefined,
      }),
      ['documentFile', 'accessPermission'],
    )

    await expectValidationReject(
      buildValidDigitalPayload({
        condition: 'Good (Light notes)',
        lendingDurationDays: 14,
        coverImage: {
          storageKey: 'covers/1234abcd-5678-90ef.png',
          originalName: 'cover.png',
          mimeType: 'image/png',
          sizeBytes: 2048,
        },
      }),
      ['condition', 'lendingDurationDays', 'coverImage'],
    )
  })

  test('8. Rejects invalid lendingDurationDays for physical resources', async () => {
    await expectValidationReject(
      buildValidPhysicalPayload({ lendingDurationDays: 30 }),
      ['lendingDurationDays'],
    )
  })

  test('9. Rejects invalid academicYear and inconsistent academicYearBucket', async () => {
    await expectValidationReject(
      buildValidDigitalPayload({ academicYear: '5th Year' }),
      ['academicYear'],
    )
    await expectValidationReject(
      buildValidDigitalPayload({
        academicYear: '1st Year',
        academicYearBucket: '3rd & 4th Year',
      }),
      ['academicYearBucket'],
    )
  })

  test('10. Rejects integrityAccepted: false', async () => {
    await expectValidationReject(
      buildValidDigitalPayload({ integrityAccepted: false }),
      ['integrityAccepted'],
    )
  })

  test('11. Defaults moderationStatus to published and rejects invalid statuses', async () => {
    const resource = new Resource(buildValidDigitalPayload())
    assert.equal(resource.moderationStatus, 'published')

    await expectValidationReject(
      buildValidDigitalPayload({ moderationStatus: 'approved' }),
      ['moderationStatus'],
    )
  })

  test('12. Derives academicYearBucket accurately across all academic years', () => {
    assert.equal(deriveAcademicYearBucket('1st Year'), '1st & 2nd Year')
    assert.equal(deriveAcademicYearBucket('2nd Year'), '1st & 2nd Year')
    assert.equal(deriveAcademicYearBucket('3rd Year'), '3rd & 4th Year')
    assert.equal(deriveAcademicYearBucket('4th Year'), '3rd & 4th Year')
    assert.equal(deriveAcademicYearBucket('Graduate'), 'Graduate')
    assert.equal(deriveAcademicYearBucket('Invalid'), null)
  })

  test('13. Enforces valid and rejects invalid file metadata (MIME, size limits, storageKey, sha256)', async () => {
    // Non-PDF digital document rejected (including .docx/.md per A1 approval)
    await expectValidationReject(
      buildValidDigitalPayload({
        documentFile: {
          storageKey: 'documents/abcd1234-ef56-7890.docx',
          originalName: 'notes.docx',
          mimeType:
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          sizeBytes: 100_000,
          sha256: SAMPLE_SHA256,
        },
      }),
      ['documentFile.mimeType'],
    )

    // Oversized PDF (> 25 MB) rejected
    await expectValidationReject(
      buildValidDigitalPayload({
        documentFile: {
          storageKey: 'documents/abcd1234-ef56-7890.pdf',
          originalName: 'huge.pdf',
          mimeType: 'application/pdf',
          sizeBytes: MAX_DOCUMENT_BYTES + 1,
          sha256: SAMPLE_SHA256,
        },
      }),
      ['documentFile.sizeBytes'],
    )

    // Path-traversal / raw filesystem storageKey & invalid sha256 rejected
    await expectValidationReject(
      buildValidDigitalPayload({
        documentFile: {
          storageKey: '/var/www/uploads/evil.pdf',
          originalName: 'evil.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 1024,
          sha256: 'not-a-sha256',
        },
      }),
      ['documentFile.storageKey', 'documentFile.sha256'],
    )

    // Unsupported cover image MIME (e.g. image/gif) & oversized cover (> 10 MB) rejected
    await expectValidationReject(
      buildValidPhysicalPayload({
        coverImage: {
          storageKey: 'covers/1234abcd-5678-90ef.gif',
          originalName: 'animated.gif',
          mimeType: 'image/gif',
          sizeBytes: MAX_COVER_IMAGE_BYTES + 1,
        },
      }),
      ['coverImage.mimeType', 'coverImage.sizeBytes'],
    )
  })
})
