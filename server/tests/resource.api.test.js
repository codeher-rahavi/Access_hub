import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'
import { ensureStorageDirectories } from '../src/services/storageService.js'
import { createResourceWithFiles } from '../src/services/resourceService.js'
import Resource from '../src/models/Resource.js'
import User from '../src/models/User.js'
import { hashPassword } from '../src/utils/passwordUtils.js'
import { signAccessToken } from '../src/utils/tokenUtils.js'

const RUN_ID = `api${Date.now().toString().slice(-6)}`
const CS_STUDENT_EMAIL = `csstudent${RUN_ID}.cs23@bitsathy.ac.in`
const MATH_STUDENT_EMAIL = `mathstudent${RUN_ID}.ma23@bitsathy.ac.in`
const MANAGER_EMAIL = `apimanager${RUN_ID}@bitsathy.ac.in`

const JPEG_FIXTURE = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff,
  0xd9,
])
const PDF_FIXTURE = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n',
  'ascii',
)

let isolatedRoot
let dirs
let prevStorageRoot
let server
let baseUrl

let csStudent
let mathStudent
let managerUser
let csToken
let mathToken
let managerToken

const createdUserIds = []
const createdResourceIds = []

function buildPhysicalForm(fields = {}, coverFixture = null) {
  const form = new FormData()
  const defaults = {
    title: 'CLRS Introduction to Algorithms',
    description:
      'Near-mint hardcover copy covering graph algorithms, DP, and amortized analysis.',
    format: 'physical',
    resourceType: 'Physical Textbook',
    department: 'Computer Science',
    subject: 'Algorithms',
    courseCode: 'cs 301',
    academicYear: '3rd Year',
    authorName: 'Thomas Cormen',
    editionOrTerm: '4th Ed.',
    visibility: 'campus',
    integrityAccepted: 'true',
    condition: 'Excellent / Near-Mint',
    lendingDurationDays: '14',
    availableImmediately: 'true',
  }

  const merged = { ...defaults, ...fields }
  for (const [key, val] of Object.entries(merged)) {
    if (val !== undefined && val !== null) {
      form.append(key, String(val))
    }
  }

  if (coverFixture) {
    form.append(
      'coverImage',
      new Blob([coverFixture.buffer], { type: coverFixture.mimeType }),
      coverFixture.filename,
    )
  }

  return form
}

function buildDigitalForm(fields = {}, docFixture = { buffer: PDF_FIXTURE, mimeType: 'application/pdf', filename: 'notes.pdf' }) {
  const form = new FormData()
  const defaults = {
    title: 'Operating Systems Deadlocks & Locks PDF',
    description:
      'Comprehensive lecture study notes covering mutexes, semaphores, and Coffman conditions.',
    format: 'digital',
    resourceType: 'Notes',
    department: 'Computer Science',
    subject: 'Operating Systems',
    courseCode: 'CS 410',
    academicYear: '4th Year',
    authorName: 'CS Student',
    editionOrTerm: 'Fall 2026',
    visibility: 'campus',
    integrityAccepted: 'true',
    accessPermission: 'downloadable',
  }

  const merged = { ...defaults, ...fields }
  for (const [key, val] of Object.entries(merged)) {
    if (val !== undefined && val !== null) {
      form.append(key, String(val))
    }
  }

  if (docFixture) {
    form.append(
      'document',
      new Blob([docFixture.buffer], { type: docFixture.mimeType }),
      docFixture.filename,
    )
  }

  return form
}

async function apiJson(route, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body,
  })
  const text = await res.text()
  const json = text ? JSON.parse(text) : null
  return { status: res.status, json, headers: res.headers }
}

before(async () => {
  assert.equal(process.env.NODE_ENV, 'test')
  prevStorageRoot = process.env.STORAGE_ROOT
  isolatedRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'accesshub-a4-api-'))
  process.env.STORAGE_ROOT = isolatedRoot
  dirs = await ensureStorageDirectories(isolatedRoot)

  await connectDB()
  assert.equal(mongoose.connection.name, 'AccessHub_Test')

  const pwHash = await hashPassword('ApiTestPass123!')
  csStudent = await User.create({
    fullName: 'CS Test Student',
    email: CS_STUDENT_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })
  mathStudent = await User.create({
    fullName: 'Math Test Student',
    email: MATH_STUDENT_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Mathematics',
    academicYear: '2nd Year',
  })
  managerUser = await User.create({
    fullName: 'API Test Manager',
    email: MANAGER_EMAIL,
    passwordHash: pwHash,
    role: 'manager',
    isVerified: true,
    standing: 'Active',
  })

  createdUserIds.push(csStudent._id, mathStudent._id, managerUser._id)
  csToken = signAccessToken(csStudent)
  mathToken = signAccessToken(mathStudent)
  managerToken = signAccessToken(managerUser)

  await new Promise((resolve) => {
    server = http.createServer(app)
    server.listen(0, '127.0.0.1', () => {
      baseUrl = `http://127.0.0.1:${server.address().port}`
      resolve()
    })
  })
})

after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
  if (mongoose.connection.readyState === 1) {
    if (createdResourceIds.length > 0) {
      await Resource.deleteMany({ _id: { $in: createdResourceIds } })
    }
    if (createdUserIds.length > 0) {
      await Resource.deleteMany({ ownerId: { $in: createdUserIds } })
      await User.deleteMany({ _id: { $in: createdUserIds } })
    }
  }
  if (isolatedRoot) {
    await fs.rm(isolatedRoot, { recursive: true, force: true })
  }
  if (prevStorageRoot === undefined) {
    delete process.env.STORAGE_ROOT
  } else {
    process.env.STORAGE_ROOT = prevStorageRoot
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close()
  }
})

describe('AccessHub A4 Resource Management REST API', () => {
  let physicalWithCoverId
  let physicalWithoutCoverId
  let digitalViewOnlyId
  let digitalDownloadableId
  let mathDeptResourceId
  let mathCourseResourceId
  let pendingReviewId

  test('1, 2, 3, 4, 5, 6, 7: Authentication, RBAC, physical/digital creation, server owner & status enforcement', async () => {
    // 1. Unauthenticated creation rejected
    const unauth = await apiJson('/api/resources', {
      method: 'POST',
      body: buildPhysicalForm(),
    })
    assert.equal(unauth.status, 401)

    // 2. Non-student (manager) cannot create resources through student endpoint
    const mgrAttempt = await apiJson('/api/resources', {
      method: 'POST',
      token: managerToken,
      body: buildPhysicalForm(),
    })
    assert.equal(mgrAttempt.status, 403)

    // 6. Client-supplied ownerId rejected
    const spoofOwner = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildPhysicalForm({ ownerId: String(mathStudent._id) }),
    })
    assert.equal(spoofOwner.status, 400)

    // 7. Client-supplied moderationStatus rejected
    const spoofModeration = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildPhysicalForm({ moderationStatus: 'pending_review' }),
    })
    assert.equal(spoofModeration.status, 400)

    // 3. Valid physical resource with cover image created by csStudent
    const physRes = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildPhysicalForm(
        {
          title: 'Alpha Physical Textbook With Cover',
        },
        { buffer: JPEG_FIXTURE, mimeType: 'image/jpeg', filename: 'clrs.jpg' },
      ),
    })
    assert.equal(physRes.status, 201)
    assert.equal(physRes.json.success, true)
    const phys = physRes.json.resource
    physicalWithCoverId = phys.id
    createdResourceIds.push(phys.id)

    // 5. ownerId derived from authenticated user; no storageKey leaked
    assert.equal(phys.owner._id, String(csStudent._id))
    assert.equal(phys.owner.fullName, 'CS Test Student')
    assert.equal('email' in phys.owner, false)
    assert.equal(phys.moderationStatus, 'published')
    assert.equal(phys.courseCode, 'CS 301')
    assert.equal(phys.coverImage.url, `/api/resources/${phys.id}/cover`)
    assert.equal('storageKey' in phys.coverImage, false)

    // Physical without cover
    const physNoCoverRes = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildPhysicalForm({
        title: 'Beta Handwritten Notes Without Cover',
        resourceType: 'Handwritten Notes',
        availableImmediately: 'false',
      }),
    })
    assert.equal(physNoCoverRes.status, 201)
    physicalWithoutCoverId = physNoCoverRes.json.resource.id
    createdResourceIds.push(physicalWithoutCoverId)
    assert.equal(physNoCoverRes.json.resource.coverImage, null)
    assert.equal(physNoCoverRes.json.resource.availabilityStatus, 'unavailable')

    // 4. Valid digital PDF resources (view-only and downloadable)
    const viewOnlyRes = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildDigitalForm({
        title: 'Gamma View Only OS Study PDF',
        accessPermission: 'view-only',
      }),
    })
    assert.equal(viewOnlyRes.status, 201)
    digitalViewOnlyId = viewOnlyRes.json.resource.id
    createdResourceIds.push(digitalViewOnlyId)
    assert.equal(viewOnlyRes.json.resource.accessPermission, 'view-only')
    assert.equal(
      viewOnlyRes.json.resource.documentFile.url,
      `/api/resources/${digitalViewOnlyId}/document`,
    )
    assert.equal('storageKey' in viewOnlyRes.json.resource.documentFile, false)

    const downloadRes = await apiJson('/api/resources', {
      method: 'POST',
      token: mathToken,
      body: buildDigitalForm({
        title: 'Delta Linear Algebra Downloadable PDF',
        department: 'Mathematics',
        subject: 'Linear Algebra',
        courseCode: 'MATH 240',
        academicYear: '2nd Year',
        authorName: 'Math Test Student',
        accessPermission: 'downloadable',
      }),
    })
    assert.equal(downloadRes.status, 201)
    digitalDownloadableId = downloadRes.json.resource.id
    createdResourceIds.push(digitalDownloadableId)

    // Restricted department and course resources owned by mathStudent
    const mathDeptRes = await apiJson('/api/resources', {
      method: 'POST',
      token: mathToken,
      body: buildDigitalForm({
        title: 'Math Department Restricted PDF',
        department: 'Mathematics',
        subject: 'Real Analysis',
        visibility: 'department',
        authorName: 'Math Test Student',
      }),
    })
    assert.equal(mathDeptRes.status, 201)
    mathDeptResourceId = mathDeptRes.json.resource.id
    createdResourceIds.push(mathDeptResourceId)

    const mathCourseRes = await apiJson('/api/resources', {
      method: 'POST',
      token: mathToken,
      body: buildPhysicalForm(
        {
          title: 'Math Course Restricted Lab Manual',
          department: 'Mathematics',
          subject: 'Calculus III',
          resourceType: 'Lab Manual',
          visibility: 'course',
          authorName: 'Math Test Student',
        },
        { buffer: JPEG_FIXTURE, mimeType: 'image/jpeg', filename: 'manual.jpg' },
      ),
    })
    assert.equal(mathCourseRes.status, 201)
    mathCourseResourceId = mathCourseRes.json.resource.id
    createdResourceIds.push(mathCourseResourceId)
  })

  test('8, 9, 10, 11, 12: File rejections, missing digital PDF, temp cleanup, and permanent rollback on DB error', async () => {
    const coversBefore = await fs.readdir(dirs.covers)
    const docsBefore = await fs.readdir(dirs.documents)

    // 8. Invalid PDF (text disguised with .pdf + application/pdf) -> 415
    const badPdf = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildDigitalForm(
        {},
        {
          buffer: Buffer.from('not a pdf header'),
          mimeType: 'application/pdf',
          filename: 'fake.pdf',
        },
      ),
    })
    assert.equal(badPdf.status, 415)

    // 9. Invalid image (.gif / mismatched bytes) -> 415
    const badImg = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildPhysicalForm(
        {},
        {
          buffer: Buffer.from('GIF89a'),
          mimeType: 'image/gif',
          filename: 'cover.gif',
        },
      ),
    })
    assert.equal(badImg.status, 415)

    // 10. Missing required digital PDF -> 400
    const missingPdf = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: buildDigitalForm({}, null),
    })
    assert.equal(missingPdf.status, 400)

    // Physical body rejected when digital file is sent -> cleans up temp file
    const physWithPdf = await apiJson('/api/resources', {
      method: 'POST',
      token: csToken,
      body: (() => {
        const f = buildPhysicalForm()
        f.append(
          'document',
          new Blob([PDF_FIXTURE], { type: 'application/pdf' }),
          'extra.pdf',
        )
        return f
      })(),
    })
    assert.equal(physWithPdf.status, 400)

    // 11. Confirm no temp files and no orphaned permanent files after validation failures
    assert.deepEqual(await fs.readdir(dirs.temp), [])
    assert.deepEqual(await fs.readdir(dirs.covers), coversBefore)
    assert.deepEqual(await fs.readdir(dirs.documents), docsBefore)

    // 12. Simulated DB creation failure rolls back newly stored files without touching prior files
    const stagedTempPath = path.join(dirs.temp, 'rollback-check.tmp')
    await fs.writeFile(stagedTempPath, PDF_FIXTURE)
    await assert.rejects(
      () =>
        createResourceWithFiles({
          user: csStudent,
          body: {
            title: 'Rollback Check Resource',
            description: 'Ensures permanent PDF file is deleted if MongoDB insert fails.',
            format: 'digital',
            resourceType: 'Notes',
            department: 'Computer Science',
            subject: 'Databases',
            academicYear: '3rd Year',
            authorName: 'CS Test Student',
            visibility: 'campus',
            integrityAccepted: 'true',
            accessPermission: 'downloadable',
          },
          uploadedFiles: {
            document: {
              tempPath: stagedTempPath,
              originalName: 'rollback.pdf',
              mimeType: 'application/pdf',
              sizeBytes: PDF_FIXTURE.length,
            },
          },
          storageRoot: isolatedRoot,
          createRecord: async () => {
            throw new Error('Simulated MongoDB write failure')
          },
        }),
      /Simulated MongoDB write failure/,
    )

    assert.deepEqual(await fs.readdir(dirs.temp), [])
    assert.deepEqual(await fs.readdir(dirs.documents), docsBefore)
  })

  test('13, 14, 15, 16, 17, 18, 19, 20: Discovery filters, search, pagination, visibility, non-published exclusion, unrated visible, ID errors', async () => {
    // Seed one non-published resource in test DB to verify exclusion
    const nonPub = await Resource.create({
      ownerId: csStudent._id,
      title: 'Hidden Pending Review PDF',
      description: 'Should never appear in Discover or public resource detail endpoints.',
      format: 'digital',
      resourceType: 'Notes',
      department: 'Computer Science',
      subject: 'Security',
      academicYear: '3rd Year',
      authorName: 'CS Test Student',
      visibility: 'campus',
      integrityAccepted: true,
      accessPermission: 'downloadable',
      documentFile: {
        storageKey: 'documents/1234abcd-0000-1111.pdf',
        originalName: 'hidden.pdf',
        mimeType: 'application/pdf',
        sizeBytes: PDF_FIXTURE.length,
        sha256: 'b'.repeat(64),
      },
      moderationStatus: 'pending_review',
    })
    pendingReviewId = String(nonPub._id)
    createdResourceIds.push(pendingReviewId)

    // 13, 14, 18: Unrated csStudent resources are returned; non-published excluded
    const discoverCs = await apiJson('/api/resources', { token: csToken })
    assert.equal(discoverCs.status, 200)
    const csIds = discoverCs.json.resources.map((r) => r.id)
    assert.ok(csIds.includes(physicalWithCoverId))
    assert.ok(csIds.includes(digitalViewOnlyId))
    assert.ok(csIds.includes(digitalDownloadableId))
    assert.equal(csIds.includes(pendingReviewId), false)

    // 19. Inaccessible department/course resources owned by mathStudent are NOT exposed to csStudent
    assert.equal(csIds.includes(mathDeptResourceId), false)
    assert.equal(csIds.includes(mathCourseResourceId), false)

    // Owner (mathStudent) CAN see their own department/course resources in discovery
    const discoverMath = await apiJson('/api/resources', { token: mathToken })
    assert.equal(discoverMath.status, 200)
    const mathIds = discoverMath.json.resources.map((r) => r.id)
    assert.ok(mathIds.includes(mathDeptResourceId))
    assert.ok(mathIds.includes(mathCourseResourceId))

    // 15. Department and subject filters
    const filteredMath = await apiJson(
      '/api/resources?department=Mathematics&subject=Linear%20Algebra',
      { token: csToken },
    )
    assert.equal(filteredMath.status, 200)
    assert.equal(filteredMath.json.resources.length, 1)
    assert.equal(filteredMath.json.resources[0].id, digitalDownloadableId)

    // 16. Pagination
    const page1 = await apiJson('/api/resources?limit=2&page=1', { token: csToken })
    const page2 = await apiJson('/api/resources?limit=2&page=2', { token: csToken })
    assert.equal(page1.status, 200)
    assert.equal(page2.status, 200)
    assert.equal(page1.json.resources.length, 2)
    assert.equal(page1.json.pagination.hasNextPage, true)
    assert.notEqual(page1.json.resources[0].id, page2.json.resources[0].id)

    // 17. Search by title/description/authorName
    const searchRes = await apiJson('/api/resources?q=Coffman', { token: csToken })
    assert.equal(searchRes.status, 200)
    assert.ok(searchRes.json.resources.some((r) => r.id === digitalViewOnlyId))

    // 14 & 20. Detail endpoint: non-published returns 404, invalid ObjectId returns 400, cross-dept returns 403
    const nonPubDetail = await apiJson(`/api/resources/${pendingReviewId}`, {
      token: csToken,
    })
    assert.equal(nonPubDetail.status, 404)

    const badIdDetail = await apiJson('/api/resources/not-an-object-id', {
      token: csToken,
    })
    assert.equal(badIdDetail.status, 400)

    const forbiddenDeptDetail = await apiJson(
      `/api/resources/${mathDeptResourceId}`,
      { token: csToken },
    )
    assert.equal(forbiddenDeptDetail.status, 403)
  })

  test('21, 22, 23, 24, 25, 26: Authorized file streaming, view-only enforcement, missing cover 404, and restricted file denial', async () => {
    // 21. Authorized cover retrieval streams JPEG with safe headers
    const coverRes = await fetch(
      `${baseUrl}/api/resources/${physicalWithCoverId}/cover`,
      { headers: { Authorization: `Bearer ${mathToken}` } },
    )
    assert.equal(coverRes.status, 200)
    assert.equal(coverRes.headers.get('content-type'), 'image/jpeg')
    assert.equal(coverRes.headers.get('x-content-type-options'), 'nosniff')
    assert.match(coverRes.headers.get('content-disposition'), /^inline;/)
    const coverBuf = Buffer.from(await coverRes.arrayBuffer())
    assert.deepEqual(coverBuf, JPEG_FIXTURE)

    // 22. Missing cover returns 404
    const missingCoverRes = await apiJson(
      `/api/resources/${physicalWithoutCoverId}/cover`,
      { token: csToken },
    )
    assert.equal(missingCoverRes.status, 404)

    // 23. Authorized inline viewing of view-only PDF works
    const viewInlineRes = await fetch(
      `${baseUrl}/api/resources/${digitalViewOnlyId}/document`,
      { headers: { Authorization: `Bearer ${mathToken}` } },
    )
    assert.equal(viewInlineRes.status, 200)
    assert.equal(viewInlineRes.headers.get('content-type'), 'application/pdf')
    assert.equal(viewInlineRes.headers.get('x-content-type-options'), 'nosniff')
    assert.match(viewInlineRes.headers.get('content-disposition'), /^inline;/)
    assert.deepEqual(Buffer.from(await viewInlineRes.arrayBuffer()), PDF_FIXTURE)

    // 24. View-only download request is rejected (403 DOWNLOAD_DISABLED)
    const viewDownloadAttempt = await apiJson(
      `/api/resources/${digitalViewOnlyId}/document?download=true`,
      { token: mathToken },
    )
    assert.equal(viewDownloadAttempt.status, 403)
    assert.equal(viewDownloadAttempt.json.code, 'DOWNLOAD_DISABLED')

    // 25. Downloadable PDF retrieval supports attachment disposition
    const dlRes = await fetch(
      `${baseUrl}/api/resources/${digitalDownloadableId}/document?download=true`,
      { headers: { Authorization: `Bearer ${csToken}` } },
    )
    assert.equal(dlRes.status, 200)
    assert.equal(dlRes.headers.get('content-type'), 'application/pdf')
    assert.equal(dlRes.headers.get('x-content-type-options'), 'nosniff')
    assert.match(dlRes.headers.get('content-disposition'), /^attachment;/)
    assert.deepEqual(Buffer.from(await dlRes.arrayBuffer()), PDF_FIXTURE)

    // 26. Unauthenticated and cross-scope unauthorized users cannot retrieve restricted files
    const unauthFile = await apiJson(
      `/api/resources/${digitalViewOnlyId}/document`,
    )
    assert.equal(unauthFile.status, 401)

    const restrictedDoc = await apiJson(
      `/api/resources/${mathDeptResourceId}/document`,
      { token: csToken },
    )
    assert.equal(restrictedDoc.status, 403)

    const restrictedCover = await apiJson(
      `/api/resources/${mathCourseResourceId}/cover`,
      { token: csToken },
    )
    assert.equal(restrictedCover.status, 403)
  })
})
