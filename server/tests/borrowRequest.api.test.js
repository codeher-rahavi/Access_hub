import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'
import BorrowRequest from '../src/models/BorrowRequest.js'
import Resource from '../src/models/Resource.js'
import User from '../src/models/User.js'
import { ensureBorrowIndexes } from '../src/scripts/ensureBorrowIndexes.js'
import {
  COMPETING_REJECTION_REASON,
  MS_PER_DAY,
  approveBorrowRequest,
  cancelBorrowRequest,
  confirmBorrowHandover,
  confirmBorrowReturn,
} from '../src/services/borrowRequestService.js'
import { hashPassword } from '../src/utils/passwordUtils.js'
import { signAccessToken } from '../src/utils/tokenUtils.js'

const RUN_ID = `brapi${Date.now().toString().slice(-6)}`
const OWNER_EMAIL = `baowner${RUN_ID}.cs23@bitsathy.ac.in`
const BORROWER1_EMAIL = `bab1${RUN_ID}.cs23@bitsathy.ac.in`
const BORROWER2_EMAIL = `bab2${RUN_ID}.cs23@bitsathy.ac.in`
const MATH_STUDENT_EMAIL = `bamath${RUN_ID}.ma23@bitsathy.ac.in`
const RESTRICTED_STUDENT_EMAIL = `barestr${RUN_ID}.cs23@bitsathy.ac.in`
const MANAGER_EMAIL = `bamgr${RUN_ID}@bitsathy.ac.in`

let server
let baseUrl

let ownerUser
let borrowerOne
let borrowerTwo
let mathStudent
let restrictedStudent
let managerUser

let ownerToken
let borrowerOneToken
let borrowerTwoToken
let mathToken
let restrictedToken
let managerToken

const createdUserIds = []
const createdResourceIds = []
const createdBorrowIds = []

async function apiJson(route, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  const text = await res.text()
  const json = text ? JSON.parse(text) : null
  return { status: res.status, json }
}

async function createResourceFixture(overrides = {}) {
  const isDigital = overrides.format === 'digital'
  const basePayload = isDigital
    ? {
        ownerId: ownerUser._id,
        title: `Digital Notes ${RUN_ID}`,
        description:
          'Digital study notes fixture that must remain rejected from borrowing.',
        format: 'digital',
        resourceType: 'Notes',
        department: 'Computer Science',
        subject: 'Operating Systems',
        courseCode: 'CS 410',
        academicYear: '4th Year',
        authorName: 'Owner Tester',
        editionOrTerm: 'Fall 2026',
        visibility: 'campus',
        integrityAccepted: true,
        accessPermission: 'downloadable',
        documentFile: {
          storageKey: `documents/${RUN_ID}abcd1234.pdf`,
          originalName: 'notes.pdf',
          mimeType: 'application/pdf',
          sizeBytes: 2048,
          sha256: 'b'.repeat(64),
        },
        moderationStatus: 'published',
      }
    : {
        ownerId: ownerUser._id,
        title: `Algorithms Book ${RUN_ID}`,
        description:
          'Clean hardcover textbook fixture used for A6.3.3 borrowing integration testing.',
        format: 'physical',
        resourceType: 'Physical Textbook',
        department: 'Computer Science',
        subject: 'Algorithms',
        courseCode: 'CS 301',
        academicYear: '3rd Year',
        authorName: 'Thomas Cormen',
        editionOrTerm: '4th Ed.',
        visibility: 'campus',
        integrityAccepted: true,
        condition: 'Excellent / Near-Mint',
        lendingDurationDays: 14,
        availableImmediately: true,
        coverImage: {
          storageKey: `covers/${RUN_ID}cover123.jpg`,
          originalName: 'cover.jpg',
          mimeType: 'image/jpeg',
          sizeBytes: 12000,
        },
        moderationStatus: 'published',
      }

  const doc = await Resource.create({ ...basePayload, ...overrides })
  createdResourceIds.push(doc._id)
  return doc
}

before(async () => {
  assert.equal(process.env.NODE_ENV, 'test')
  await connectDB()
  assert.equal(mongoose.connection.name, 'AccessHub_Test')

  await ensureBorrowIndexes({
    expectedDbName: 'AccessHub_Test',
    manageConnection: false,
  })

  const pwHash = await hashPassword('BorrowApi123!')

  ownerUser = await User.create({
    fullName: 'API Borrow Owner',
    email: OWNER_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '4th Year',
    phone: '9876543210',
    pickupLocation: 'Main Library Gate',
  })
  borrowerOne = await User.create({
    fullName: 'API Borrower One',
    email: BORROWER1_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '3rd Year',
    phone: '9123456780',
  })
  borrowerTwo = await User.create({
    fullName: 'API Borrower Two',
    email: BORROWER2_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '2nd Year',
  })
  mathStudent = await User.create({
    fullName: 'API Math Student',
    email: MATH_STUDENT_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Mathematics',
    academicYear: '2nd Year',
  })
  restrictedStudent = await User.create({
    fullName: 'API Restricted Student',
    email: RESTRICTED_STUDENT_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Restricted',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })
  managerUser = await User.create({
    fullName: 'API Manager User',
    email: MANAGER_EMAIL,
    passwordHash: pwHash,
    role: 'manager',
    isVerified: true,
    standing: 'Active',
  })

  createdUserIds.push(
    ownerUser._id,
    borrowerOne._id,
    borrowerTwo._id,
    mathStudent._id,
    restrictedStudent._id,
    managerUser._id,
  )

  ownerToken = signAccessToken(ownerUser)
  borrowerOneToken = signAccessToken(borrowerOne)
  borrowerTwoToken = signAccessToken(borrowerTwo)
  mathToken = signAccessToken(mathStudent)
  restrictedToken = signAccessToken(restrictedStudent)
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
    if (createdBorrowIds.length > 0) {
      await BorrowRequest.deleteMany({ _id: { $in: createdBorrowIds } })
    }
    if (createdResourceIds.length > 0) {
      await BorrowRequest.deleteMany({
        resourceId: { $in: createdResourceIds },
      })
      await Resource.deleteMany({ _id: { $in: createdResourceIds } })
    }
    if (createdUserIds.length > 0) {
      await BorrowRequest.deleteMany({
        $or: [
          { borrowerId: { $in: createdUserIds } },
          { ownerId: { $in: createdUserIds } },
        ],
      })
      await Resource.deleteMany({ ownerId: { $in: createdUserIds } })
      await User.deleteMany({ _id: { $in: createdUserIds } })
    }
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close()
  }
})

describe('AccessHub A6.3.3 Core Borrowing REST API', () => {
  test('Creation: auth/RBAC, validation, eligibility, visibility, duplicates, multi-requester, and server-field protection', async () => {
    const physicalAvailable = await createResourceFixture({
      title: `CLRS Creation Test ${RUN_ID}`,
      lendingDurationDays: 14,
    })
    const digitalDoc = await createResourceFixture({ format: 'digital' })
    const unpublishedPhysical = await createResourceFixture({
      title: `Unpublished Book ${RUN_ID}`,
      moderationStatus: 'pending_review',
    })
    const unavailablePhysical = await createResourceFixture({
      title: `Unavailable Book ${RUN_ID}`,
      availableImmediately: false,
      availabilityStatus: 'unavailable',
    })
    const deptPhysical = await createResourceFixture({
      title: `CS Dept Only Book ${RUN_ID}`,
      visibility: 'department',
      department: 'Computer Science',
    })

    // Unauthenticated & manager blocked
    const unauth = await apiJson('/api/borrow-requests', {
      method: 'POST',
      body: { resourceId: String(physicalAvailable._id), requestedDurationDays: 7 },
    })
    assert.equal(unauth.status, 401)

    const mgrRes = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: managerToken,
      body: { resourceId: String(physicalAvailable._id), requestedDurationDays: 7 },
    })
    assert.equal(mgrRes.status, 403)
    assert.equal(mgrRes.json.code, 'FORBIDDEN_ROLE')

    // Restricted student cannot create new borrow requests
    const restrictedCreate = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: restrictedToken,
      body: { resourceId: String(physicalAvailable._id), requestedDurationDays: 7 },
    })
    assert.equal(restrictedCreate.status, 403)
    assert.equal(restrictedCreate.json.code, 'ACCOUNT_RESTRICTED')

    // Invalid duration & exceeding owner max (21 > 14)
    const badDuration = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(physicalAvailable._id), requestedDurationDays: 10 },
    })
    assert.equal(badDuration.status, 400)

    const overMaxDuration = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(physicalAvailable._id), requestedDurationDays: 21 },
    })
    assert.equal(overMaxDuration.status, 400)
    assert.equal(overMaxDuration.json.code, 'DURATION_EXCEEDS_MAX')

    // Client cannot inject server-managed fields
    const spoofed = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: {
        resourceId: String(physicalAvailable._id),
        requestedDurationDays: 7,
        ownerId: String(borrowerOne._id),
      },
    })
    assert.equal(spoofed.status, 400)
    assert.equal(spoofed.json.code, 'FORBIDDEN_CLIENT_FIELD')

    // Self-borrow rejected
    const selfBorrow = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: ownerToken,
      body: { resourceId: String(physicalAvailable._id), requestedDurationDays: 7 },
    })
    assert.equal(selfBorrow.status, 400)
    assert.equal(selfBorrow.json.code, 'SELF_BORROW_FORBIDDEN')

    // Digital, unpublished, unavailable, and department-restricted resources rejected
    const digitalAttempt = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(digitalDoc._id), requestedDurationDays: 7 },
    })
    assert.equal(digitalAttempt.status, 400)
    assert.equal(digitalAttempt.json.code, 'DIGITAL_NOT_BORROWABLE')

    const unpubAttempt = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(unpublishedPhysical._id), requestedDurationDays: 7 },
    })
    assert.equal(unpubAttempt.status, 404)

    const unavailAttempt = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(unavailablePhysical._id), requestedDurationDays: 7 },
    })
    assert.equal(unavailAttempt.status, 409)
    assert.equal(unavailAttempt.json.code, 'RESOURCE_NOT_AVAILABLE')

    const invisibleAttempt = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: mathToken,
      body: { resourceId: String(deptPhysical._id), requestedDurationDays: 7 },
    })
    assert.equal(invisibleAttempt.status, 403)
    assert.equal(invisibleAttempt.json.code, 'RESOURCE_ACCESS_DENIED')

    // Valid request succeeds -> server derives ownerId, borrowerId, pending, history; does NOT reserve resource
    const validCreate1 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: {
        resourceId: String(physicalAvailable._id),
        requestedDurationDays: 14,
        proposedReturnDate: '2027-02-01T00:00:00.000Z',
        borrowerMessage: 'Need this for CS 301 graphs prep.',
      },
    })
    assert.equal(validCreate1.status, 201)
    assert.equal(validCreate1.json.success, true)
    assert.equal(validCreate1.json.borrowRequest.status, 'pending')
    assert.equal(
      validCreate1.json.borrowRequest.borrowerId,
      String(borrowerOne._id),
    )
    assert.equal(validCreate1.json.borrowRequest.ownerId, String(ownerUser._id))
    assert.equal(validCreate1.json.borrowRequest.statusHistory.length, 1)
    assert.equal('email' in validCreate1.json.borrowRequest.owner, false)
    assert.equal(
      'storageKey' in validCreate1.json.borrowRequest.resource.coverImage,
      false,
    )
    createdBorrowIds.push(validCreate1.json.borrowRequest._id)

    // Pending request must NOT reserve resource
    const afterCreateRes = await Resource.findById(physicalAvailable._id)
    assert.equal(afterCreateRes.availabilityStatus, 'available')

    // Duplicate open request by same borrower rejected with 409
    const duplicate = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: {
        resourceId: String(physicalAvailable._id),
        requestedDurationDays: 7,
      },
    })
    assert.equal(duplicate.status, 409)
    assert.equal(duplicate.json.code, 'DUPLICATE_BORROW_REQUEST')

    // Different student CAN submit another pending request on same available resource
    const validCreate2 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: {
        resourceId: String(physicalAvailable._id),
        requestedDurationDays: 7,
        borrowerMessage: 'Also interested if available.',
      },
    })
    assert.equal(validCreate2.status, 201)
    createdBorrowIds.push(validCreate2.json.borrowRequest._id)
  })

  test('Listing & Detail Access: scoping, filters, pagination, restricted viewing, and field redaction', async () => {
    const bookAlpha = await createResourceFixture({
      title: `Linear Algebra Alpha ${RUN_ID}`,
      courseCode: 'MATH 240',
      department: 'Mathematics',
    })
    const bookBeta = await createResourceFixture({
      title: `Database Systems Beta ${RUN_ID}`,
      courseCode: 'CS 320',
      department: 'Computer Science',
    })

    const reqAlpha = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(bookAlpha._id), requestedDurationDays: 7 },
    })
    assert.equal(reqAlpha.status, 201)
    createdBorrowIds.push(reqAlpha.json.borrowRequest._id)

    const reqBeta = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(bookBeta._id), requestedDurationDays: 14 },
    })
    assert.equal(reqBeta.status, 201)
    createdBorrowIds.push(reqBeta.json.borrowRequest._id)

    // Pre-existing record for restrictedStudent so we verify restricted users can read their loans
    const restrictedExisting = await BorrowRequest.create({
      resourceId: bookAlpha._id,
      borrowerId: restrictedStudent._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      status: 'active',
      borrowedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    })
    createdBorrowIds.push(restrictedExisting._id)

    // Restricted user sees own overdue loan & can filter ?status=overdue
    const restrictedList = await apiJson(
      '/api/borrow-requests/my?status=overdue',
      { token: restrictedToken },
    )
    assert.equal(restrictedList.status, 200)
    assert.equal(restrictedList.json.borrowRequests.length, 1)
    assert.equal(
      restrictedList.json.borrowRequests[0]._id,
      String(restrictedExisting._id),
    )
    assert.equal(restrictedList.json.borrowRequests[0].isOverdue, true)
    assert.equal(restrictedList.json.borrowRequests[0].displayStatus, 'overdue')
    assert.equal(restrictedList.json.summary.overdue, 1)

    // BorrowerOne sees only own requests with search + pagination
    const b1Page1 = await apiJson(
      `/api/borrow-requests/my?q=Alpha&limit=1&page=1`,
      { token: borrowerOneToken },
    )
    assert.equal(b1Page1.status, 200)
    assert.equal(b1Page1.json.borrowRequests.length, 1)
    assert.equal(
      b1Page1.json.borrowRequests[0].resource.title,
      `Linear Algebra Alpha ${RUN_ID}`,
    )
    assert.equal(b1Page1.json.borrowRequests[0].viewerRole, 'borrower')
    assert.equal('email' in b1Page1.json.borrowRequests[0].owner, false)
    assert.equal('phone' in b1Page1.json.borrowRequests[0].owner, false)
    assert.equal(
      'pickupLocation' in b1Page1.json.borrowRequests[0].owner,
      false,
    )

    // BorrowerTwo does NOT see BorrowerOne's bookBeta request in /my
    const b2Beta = await apiJson(
      `/api/borrow-requests/my?q=${encodeURIComponent(`Database Systems Beta ${RUN_ID}`)}`,
      { token: borrowerTwoToken },
    )
    assert.equal(b2Beta.status, 200)
    assert.equal(b2Beta.json.borrowRequests.length, 0)

    // Owner incoming list filtered by resourceId
    const incomingFiltered = await apiJson(
      `/api/borrow-requests/incoming?resourceId=${String(bookBeta._id)}`,
      { token: ownerToken },
    )
    assert.equal(incomingFiltered.status, 200)
    assert.equal(incomingFiltered.json.borrowRequests.length, 1)
    assert.equal(incomingFiltered.json.borrowRequests[0].viewerRole, 'owner')
    assert.equal(
      'email' in incomingFiltered.json.borrowRequests[0].borrower,
      false,
    )

    // Detail access: borrower & owner allowed; unrelated student gets 403; bad ID gets 400; missing gets 404
    const ownerDetail = await apiJson(
      `/api/borrow-requests/${reqBeta.json.borrowRequest._id}`,
      { token: ownerToken },
    )
    assert.equal(ownerDetail.status, 200)
    assert.equal(ownerDetail.json.viewerRole, 'owner')

    const unrelatedDetail = await apiJson(
      `/api/borrow-requests/${reqBeta.json.borrowRequest._id}`,
      { token: mathToken },
    )
    assert.equal(unrelatedDetail.status, 403)
    assert.equal(unrelatedDetail.json.code, 'BORROW_ACCESS_DENIED')

    const badDetail = await apiJson('/api/borrow-requests/invalid-id', {
      token: ownerToken,
    })
    assert.equal(badDetail.status, 400)

    const missingDetail = await apiJson(
      `/api/borrow-requests/${new mongoose.Types.ObjectId()}`,
      { token: ownerToken },
    )
    assert.equal(missingDetail.status, 404)
  })

  test('Approval: permissions, duration check, atomic reservation, competing auto-rejection, rollback, non-pending conflict, and race condition', async () => {
    const book = await createResourceFixture({
      title: `Approval Race Book ${RUN_ID}`,
      lendingDurationDays: 14,
    })

    // Create 3 competing pending requests
    const r1 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(book._id), requestedDurationDays: 14 },
    })
    const r2 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: { resourceId: String(book._id), requestedDurationDays: 14 },
    })
    const r3 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: mathToken,
      body: { resourceId: String(book._id), requestedDurationDays: 7 },
    })
    assert.equal(r1.status, 201)
    assert.equal(r2.status, 201)
    assert.equal(r3.status, 201)
    const id1 = r1.json.borrowRequest._id
    const id2 = r2.json.borrowRequest._id
    const id3 = r3.json.borrowRequest._id
    createdBorrowIds.push(id1, id2, id3)

    // Borrower and unrelated student cannot approve
    const borrowerApprove = await apiJson(`/api/borrow-requests/${id1}/approve`, {
      method: 'PATCH',
      token: borrowerOneToken,
      body: {},
    })
    assert.equal(borrowerApprove.status, 403)
    assert.equal(borrowerApprove.json.code, 'NOT_RESOURCE_OWNER')

    const unrelatedApprove = await apiJson(
      `/api/borrow-requests/${id1}/approve`,
      {
        method: 'PATCH',
        token: mathToken,
        body: {},
      },
    )
    assert.equal(unrelatedApprove.status, 403)

    // Invalid duration (approvedDurationDays > requestedDurationDays for id3 which requested 7)
    const invalidApproveDuration = await apiJson(
      `/api/borrow-requests/${id3}/approve`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { approvedDurationDays: 14 },
      },
    )
    assert.equal(invalidApproveDuration.status, 400)
    assert.equal(invalidApproveDuration.json.code, 'APPROVED_EXCEEDS_REQUESTED')

    // Restricted owner cannot approve
    await User.updateOne(
      { _id: ownerUser._id },
      { $set: { standing: 'Restricted' } },
    )
    const restrictedOwnerApprove = await apiJson(
      `/api/borrow-requests/${id1}/approve`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      },
    )
    assert.equal(restrictedOwnerApprove.status, 403)
    assert.equal(restrictedOwnerApprove.json.code, 'ACCOUNT_RESTRICTED')
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Active' } })

    // Failed approval inside transaction MUST roll back Resource availabilityStatus to 'available'
    await assert.rejects(
      async () =>
        approveBorrowRequest({
          user: ownerUser,
          borrowRequestId: id1,
          body: {},
          afterReserveHook: async () => {
            throw new Error('Simulated crash after reserving resource')
          },
        }),
      /Simulated crash/,
    )
    const afterFailBook = await Resource.findById(book._id)
    assert.equal(afterFailBook.availabilityStatus, 'available')
    const afterFailReq1 = await BorrowRequest.findById(id1)
    assert.equal(afterFailReq1.status, 'pending')

    // Concurrent approval race: fire id1 and id2 simultaneously via Promise.all
    const [raceA, raceB] = await Promise.all([
      apiJson(`/api/borrow-requests/${id1}/approve`, {
        method: 'PATCH',
        token: ownerToken,
        body: { approvedDurationDays: 7, decisionReason: 'Approved first' },
      }),
      apiJson(`/api/borrow-requests/${id2}/approve`, {
        method: 'PATCH',
        token: ownerToken,
        body: { approvedDurationDays: 14, decisionReason: 'Approved second' },
      }),
    ])

    const statuses = [raceA.status, raceB.status].sort((a, b) => a - b)
    assert.deepEqual(statuses, [200, 409])

    const winner = raceA.status === 200 ? raceA.json.borrowRequest : raceB.json.borrowRequest
    assert.equal(winner.status, 'approved')

    // Verify DB invariant: exactly 1 approved, the other two auto-rejected with exact reason, Resource='borrowed'
    const allForBook = await BorrowRequest.find({ resourceId: book._id })
    const approvedList = allForBook.filter((d) => d.status === 'approved')
    const rejectedList = allForBook.filter((d) => d.status === 'rejected')
    assert.equal(approvedList.length, 1)
    assert.equal(rejectedList.length, 2)
    for (const rej of rejectedList) {
      assert.equal(rej.decisionReason, COMPETING_REJECTION_REASON)
      assert.equal(String(rej.decisionBy), String(ownerUser._id))
      assert.ok(rej.decisionAt instanceof Date)
    }

    const reservedBook = await Resource.findById(book._id)
    assert.equal(reservedBook.availabilityStatus, 'borrowed')

    // Re-approving an already approved or rejected request returns 409
    const repeatApprove = await apiJson(
      `/api/borrow-requests/${winner._id}/approve`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      },
    )
    assert.equal(repeatApprove.status, 409)
    assert.equal(repeatApprove.json.code, 'INVALID_STATUS_TRANSITION')

    // Approval fails safely when resource is unavailable (e.g. second book marked unavailable after request created)
    const bookUnavailLater = await createResourceFixture({
      title: `Becomes Unavailable ${RUN_ID}`,
    })
    const reqLater = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(bookUnavailLater._id), requestedDurationDays: 7 },
    })
    createdBorrowIds.push(reqLater.json.borrowRequest._id)
    await Resource.updateOne(
      { _id: bookUnavailLater._id },
      { $set: { availabilityStatus: 'unavailable' } },
    )
    const approveUnavailable = await apiJson(
      `/api/borrow-requests/${reqLater.json.borrowRequest._id}/approve`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(approveUnavailable.status, 409)
    assert.equal(approveUnavailable.json.code, 'RESOURCE_NOT_AVAILABLE')
  })

  test('Rejection: permissions, restricted owner allowed, resource availability unchanged, and non-pending conflict', async () => {
    const book = await createResourceFixture({
      title: `Reject Test Book ${RUN_ID}`,
    })

    const r1 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(book._id), requestedDurationDays: 14 },
    })
    assert.equal(r1.status, 201)
    const reqId = r1.json.borrowRequest._id
    createdBorrowIds.push(reqId)

    // Borrower & unrelated student cannot reject
    const borrowerReject = await apiJson(
      `/api/borrow-requests/${reqId}/reject`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { decisionReason: 'Self reject attempt' },
      },
    )
    assert.equal(borrowerReject.status, 403)
    assert.equal(borrowerReject.json.code, 'NOT_RESOURCE_OWNER')

    const unrelatedReject = await apiJson(
      `/api/borrow-requests/${reqId}/reject`,
      {
        method: 'PATCH',
        token: mathToken,
        body: {},
      },
    )
    assert.equal(unrelatedReject.status, 403)

    // Restricted owner CAN reject incoming pending request
    await User.updateOne(
      { _id: ownerUser._id },
      { $set: { standing: 'Restricted' } },
    )
    const ownerReject = await apiJson(`/api/borrow-requests/${reqId}/reject`, {
      method: 'PATCH',
      token: ownerToken,
      body: { decisionReason: 'Using book for exam prep this week.' },
    })
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Active' } })

    assert.equal(ownerReject.status, 200)
    assert.equal(ownerReject.json.borrowRequest.status, 'rejected')
    assert.equal(
      ownerReject.json.borrowRequest.decisionReason,
      'Using book for exam prep this week.',
    )
    assert.equal(
      ownerReject.json.borrowRequest.decisionBy,
      String(ownerUser._id),
    )

    // Resource remains available
    const bookAfterReject = await Resource.findById(book._id)
    assert.equal(bookAfterReject.availabilityStatus, 'available')

    // Rejecting non-pending request returns 409
    const repeatReject = await apiJson(`/api/borrow-requests/${reqId}/reject`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    assert.equal(repeatReject.status, 409)
    assert.equal(repeatReject.json.code, 'INVALID_STATUS_TRANSITION')
  })

  test('Cancellation (Pending): borrower succeeds, empty vs custom reason, owner/unrelated blocked, restricted borrower allowed, and repeat conflicts', async () => {
    const book = await createResourceFixture({
      title: `Cancel Pending Book ${RUN_ID}`,
    })

    // Create two pending requests (borrowerOne and borrowerTwo)
    const r1 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(book._id), requestedDurationDays: 7 },
    })
    assert.equal(r1.status, 201)
    const pendingId1 = r1.json.borrowRequest._id
    createdBorrowIds.push(pendingId1)

    // Unauthenticated, manager, bad ID, missing ID, and forbidden client fields
    const unauthCancel = await apiJson(`/api/borrow-requests/${pendingId1}/cancel`, {
      method: 'PATCH',
      body: {},
    })
    assert.equal(unauthCancel.status, 401)

    const mgrCancel = await apiJson(`/api/borrow-requests/${pendingId1}/cancel`, {
      method: 'PATCH',
      token: managerToken,
      body: {},
    })
    assert.equal(mgrCancel.status, 403)
    assert.equal(mgrCancel.json.code, 'FORBIDDEN_ROLE')

    const badIdCancel = await apiJson('/api/borrow-requests/not-an-id/cancel', {
      method: 'PATCH',
      token: borrowerOneToken,
      body: {},
    })
    assert.equal(badIdCancel.status, 400)

    const missingCancel = await apiJson(
      `/api/borrow-requests/${new mongoose.Types.ObjectId()}/cancel`,
      { method: 'PATCH', token: borrowerOneToken, body: {} },
    )
    assert.equal(missingCancel.status, 404)

    const spoofedCancel = await apiJson(`/api/borrow-requests/${pendingId1}/cancel`, {
      method: 'PATCH',
      token: borrowerOneToken,
      body: { status: 'cancelled' },
    })
    assert.equal(spoofedCancel.status, 400)
    assert.equal(spoofedCancel.json.code, 'FORBIDDEN_CLIENT_FIELD')

    // Owner and unrelated student cannot cancel a pending request
    const ownerPendingCancel = await apiJson(
      `/api/borrow-requests/${pendingId1}/cancel`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { reason: 'Owner should use reject instead' },
      },
    )
    assert.equal(ownerPendingCancel.status, 403)
    assert.equal(ownerPendingCancel.json.code, 'NOT_BORROW_BORROWER')

    const unrelatedPendingCancel = await apiJson(
      `/api/borrow-requests/${pendingId1}/cancel`,
      { method: 'PATCH', token: mathToken, body: {} },
    )
    assert.equal(unrelatedPendingCancel.status, 403)
    assert.equal(unrelatedPendingCancel.json.code, 'BORROW_ACCESS_DENIED')

    // Borrower cancels pending request with reason -> metadata + history recorded, resource unchanged
    const borrowerCancel = await apiJson(
      `/api/borrow-requests/${pendingId1}/cancel`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { reason: 'Found a copy in the department library.' },
      },
    )
    assert.equal(borrowerCancel.status, 200)
    assert.equal(borrowerCancel.json.success, true)
    assert.equal(borrowerCancel.json.borrowRequest.status, 'cancelled')
    assert.equal(
      borrowerCancel.json.borrowRequest.cancellation.cancelledBy,
      String(borrowerOne._id),
    )
    assert.ok(borrowerCancel.json.borrowRequest.cancellation.cancelledAt)
    assert.equal(
      borrowerCancel.json.borrowRequest.cancellation.reason,
      'Found a copy in the department library.',
    )
    assert.equal(borrowerCancel.json.borrowRequest.statusHistory.length, 2)
    assert.equal(borrowerCancel.json.borrowRequest.statusHistory[1].status, 'cancelled')

    const bookAfterPendingCancel = await Resource.findById(book._id)
    assert.equal(bookAfterPendingCancel.availabilityStatus, 'available')

    // Repeated cancellation returns 409 conflict
    const repeatPendingCancel = await apiJson(
      `/api/borrow-requests/${pendingId1}/cancel`,
      { method: 'PATCH', token: borrowerOneToken, body: {} },
    )
    assert.equal(repeatPendingCancel.status, 409)
    assert.equal(repeatPendingCancel.json.code, 'INVALID_STATUS_TRANSITION')

    // Restricted borrower can cancel an existing pending request (with empty body)
    const restrictedPending = await BorrowRequest.create({
      resourceId: book._id,
      borrowerId: restrictedStudent._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      status: 'pending',
    })
    createdBorrowIds.push(restrictedPending._id)

    const restrictedCancel = await apiJson(
      `/api/borrow-requests/${restrictedPending._id}/cancel`,
      { method: 'PATCH', token: restrictedToken, body: {} },
    )
    assert.equal(restrictedCancel.status, 200)
    assert.equal(restrictedCancel.json.borrowRequest.status, 'cancelled')
    assert.equal(restrictedCancel.json.borrowRequest.cancellation.reason, '')
  })

  test('Cancellation (Approved & Guards): borrower/owner/partial-handover cancel, restoration rules, restricted participants, blocked statuses, and tx/concurrency safety', async () => {
    // 1. Borrower cancels approved reservation -> restores published borrowed Resource to available
    const book1 = await createResourceFixture({
      title: `Approved Borrower Cancel ${RUN_ID}`,
    })
    const create1 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(book1._id), requestedDurationDays: 7 },
    })
    const id1 = create1.json.borrowRequest._id
    createdBorrowIds.push(id1)

    const approve1 = await apiJson(`/api/borrow-requests/${id1}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    assert.equal(approve1.status, 200)
    assert.equal((await Resource.findById(book1._id)).availabilityStatus, 'borrowed')

    // Unrelated user cannot cancel approved reservation
    const unrelatedApprovedCancel = await apiJson(
      `/api/borrow-requests/${id1}/cancel`,
      { method: 'PATCH', token: mathToken, body: {} },
    )
    assert.equal(unrelatedApprovedCancel.status, 403)
    assert.equal(unrelatedApprovedCancel.json.code, 'BORROW_ACCESS_DENIED')

    const borrowerApprovedCancel = await apiJson(
      `/api/borrow-requests/${id1}/cancel`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { reason: 'Schedule conflict for pickup.' },
      },
    )
    assert.equal(borrowerApprovedCancel.status, 200)
    assert.equal(borrowerApprovedCancel.json.borrowRequest.status, 'cancelled')
    assert.equal(
      borrowerApprovedCancel.json.borrowRequest.cancellation.cancelledBy,
      String(borrowerOne._id),
    )
    assert.equal((await Resource.findById(book1._id)).availabilityStatus, 'available')

    // Repeat approved cancellation returns 409
    const repeatApprovedCancel = await apiJson(
      `/api/borrow-requests/${id1}/cancel`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(repeatApprovedCancel.status, 409)
    assert.equal(repeatApprovedCancel.json.code, 'INVALID_STATUS_TRANSITION')

    // 2. Owner cancels approved reservation after ONE party confirmed handover -> restores available
    const book2 = await createResourceFixture({
      title: `Approved Owner Cancel After Partial Handover ${RUN_ID}`,
    })
    const create2 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(book2._id), requestedDurationDays: 7 },
    })
    const id2 = create2.json.borrowRequest._id
    createdBorrowIds.push(id2)
    await apiJson(`/api/borrow-requests/${id2}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    await BorrowRequest.updateOne(
      { _id: id2 },
      { $set: { 'handover.ownerConfirmedAt': new Date() } },
    )

    const ownerApprovedCancel = await apiJson(
      `/api/borrow-requests/${id2}/cancel`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { reason: 'Pickup window missed.' },
      },
    )
    assert.equal(ownerApprovedCancel.status, 200)
    assert.equal(ownerApprovedCancel.json.borrowRequest.status, 'cancelled')
    assert.equal(
      ownerApprovedCancel.json.borrowRequest.cancellation.cancelledBy,
      String(ownerUser._id),
    )
    assert.equal((await Resource.findById(book2._id)).availabilityStatus, 'available')

    // 3. Borrower can cancel after only borrower confirmed handover (one-sided handover)
    const book2b = await createResourceFixture({
      title: `Approved Borrower Cancel Partial Handover ${RUN_ID}`,
    })
    const approvedOneSide = await BorrowRequest.create({
      resourceId: book2b._id,
      borrowerId: borrowerTwo._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
      handover: { borrowerConfirmedAt: new Date() },
    })
    createdBorrowIds.push(approvedOneSide._id)
    await Resource.updateOne(
      { _id: book2b._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    const borrowerPartialCancel = await apiJson(
      `/api/borrow-requests/${approvedOneSide._id}/cancel`,
      { method: 'PATCH', token: borrowerTwoToken, body: {} },
    )
    assert.equal(borrowerPartialCancel.status, 200)
    assert.equal(borrowerPartialCancel.json.borrowRequest.status, 'cancelled')
    assert.equal((await Resource.findById(book2b._id)).availabilityStatus, 'available')

    // 4. Does NOT restore unpublished/removed Resource & does NOT overwrite unavailable Resource
    const removedBook = await createResourceFixture({
      title: `Removed Book Cancel ${RUN_ID}`,
    })
    const removedReq = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(removedBook._id), requestedDurationDays: 7 },
    })
    createdBorrowIds.push(removedReq.json.borrowRequest._id)
    await apiJson(`/api/borrow-requests/${removedReq.json.borrowRequest._id}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    await Resource.updateOne(
      { _id: removedBook._id },
      { $set: { moderationStatus: 'removed' } },
    )

    const removedCancel = await apiJson(
      `/api/borrow-requests/${removedReq.json.borrowRequest._id}/cancel`,
      { method: 'PATCH', token: borrowerOneToken, body: {} },
    )
    assert.equal(removedCancel.status, 200)
    assert.equal((await Resource.findById(removedBook._id)).availabilityStatus, 'unavailable')

    const unavailBook = await createResourceFixture({
      title: `Unavailable Preserved Cancel ${RUN_ID}`,
    })
    const unavailReq = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(unavailBook._id), requestedDurationDays: 7 },
    })
    createdBorrowIds.push(unavailReq.json.borrowRequest._id)
    await apiJson(`/api/borrow-requests/${unavailReq.json.borrowRequest._id}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    await Resource.updateOne(
      { _id: unavailBook._id },
      { $set: { availabilityStatus: 'unavailable' } },
    )

    const unavailCancel = await apiJson(
      `/api/borrow-requests/${unavailReq.json.borrowRequest._id}/cancel`,
      { method: 'PATCH', token: borrowerOneToken, body: {} },
    )
    assert.equal(unavailCancel.status, 200)
    assert.equal((await Resource.findById(unavailBook._id)).availabilityStatus, 'unavailable')

    // 5. Does NOT restore availability when another open hold exists
    const heldBook = await createResourceFixture({
      title: `Other Hold Exists Cancel ${RUN_ID}`,
    })
    const heldReq = await BorrowRequest.create({
      resourceId: heldBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
    })
    createdBorrowIds.push(heldReq._id)
    await Resource.updateOne(
      { _id: heldBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    const heldResult = await cancelBorrowRequest({
      user: borrowerOne,
      borrowRequestId: String(heldReq._id),
      body: {},
      checkOpenHold: async () => true,
    })
    assert.equal(heldResult.status, 'cancelled')
    assert.equal((await Resource.findById(heldBook._id)).availabilityStatus, 'borrowed')

    // 6. Restricted borrower & restricted owner can cancel existing approved reservations
    const restrBook = await createResourceFixture({
      title: `Restricted Participants Approved Cancel ${RUN_ID}`,
    })
    const restrApproved = await BorrowRequest.create({
      resourceId: restrBook._id,
      borrowerId: restrictedStudent._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
    })
    createdBorrowIds.push(restrApproved._id)
    await Resource.updateOne(
      { _id: restrBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    // Temporarily restrict owner too and verify owner can cancel existing approved reservation
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Restricted' } })
    const restrOwnerCancel = await apiJson(
      `/api/borrow-requests/${restrApproved._id}/cancel`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Active' } })
    assert.equal(restrOwnerCancel.status, 200)
    assert.equal(restrOwnerCancel.json.borrowRequest.status, 'cancelled')
    assert.equal((await Resource.findById(restrBook._id)).availabilityStatus, 'available')

    const restrApproved2 = await BorrowRequest.create({
      resourceId: restrBook._id,
      borrowerId: restrictedStudent._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
    })
    createdBorrowIds.push(restrApproved2._id)
    await Resource.updateOne(
      { _id: restrBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )
    const restrBorrowerCancel = await apiJson(
      `/api/borrow-requests/${restrApproved2._id}/cancel`,
      { method: 'PATCH', token: restrictedToken, body: {} },
    )
    assert.equal(restrBorrowerCancel.status, 200)
    assert.equal(restrBorrowerCancel.json.borrowRequest.status, 'cancelled')
    assert.equal((await Resource.findById(restrBook._id)).availabilityStatus, 'available')

    // 7. Active and return_requested borrowings CANNOT be cancelled
    const activeBook = await createResourceFixture({
      title: `Active ReturnRequested No Cancel ${RUN_ID}`,
    })
    const activeDoc = await BorrowRequest.create({
      resourceId: activeBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'active',
      borrowedAt: new Date(),
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    })
    createdBorrowIds.push(activeDoc._id)
    await Resource.updateOne(
      { _id: activeBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    const activeCancel = await apiJson(`/api/borrow-requests/${activeDoc._id}/cancel`, {
      method: 'PATCH',
      token: borrowerOneToken,
      body: {},
    })
    assert.equal(activeCancel.status, 409)
    assert.equal(activeCancel.json.code, 'INVALID_STATUS_TRANSITION')

    await BorrowRequest.updateOne(
      { _id: activeDoc._id },
      { $set: { status: 'return_requested' } },
    )
    const returnReqCancel = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/cancel`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(returnReqCancel.status, 409)
    assert.equal(returnReqCancel.json.code, 'INVALID_STATUS_TRANSITION')
    assert.equal((await Resource.findById(activeBook._id)).availabilityStatus, 'borrowed')

    // 8. Transaction rollback safety: failed approved cancel rolls back BOTH BorrowRequest & Resource
    const txBook = await createResourceFixture({
      title: `Tx Rollback Cancel ${RUN_ID}`,
    })
    const txReq = await BorrowRequest.create({
      resourceId: txBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
    })
    createdBorrowIds.push(txReq._id)
    await Resource.updateOne(
      { _id: txBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    await assert.rejects(
      async () =>
        cancelBorrowRequest({
          user: borrowerOne,
          borrowRequestId: String(txReq._id),
          body: { reason: 'Should roll back' },
          afterCancelHook: async () => {
            throw new Error('Simulated crash after restoring resource')
          },
        }),
      /Simulated crash/,
    )
    assert.equal((await BorrowRequest.findById(txReq._id)).status, 'approved')
    assert.equal((await Resource.findById(txBook._id)).availabilityStatus, 'borrowed')

    // 9. Concurrency: simultaneous borrower + owner approved cancellations & pending cancel vs approve race
    const [concA, concB] = await Promise.all([
      apiJson(`/api/borrow-requests/${txReq._id}/cancel`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { reason: 'Borrower concurrent cancel' },
      }),
      apiJson(`/api/borrow-requests/${txReq._id}/cancel`, {
        method: 'PATCH',
        token: ownerToken,
        body: { reason: 'Owner concurrent cancel' },
      }),
    ])
    assert.deepEqual([concA.status, concB.status].sort((a, b) => a - b), [200, 409])
    assert.equal((await BorrowRequest.findById(txReq._id)).status, 'cancelled')
    assert.equal((await Resource.findById(txBook._id)).availabilityStatus, 'available')

    const raceBook = await createResourceFixture({
      title: `Pending Cancel vs Approve Race ${RUN_ID}`,
    })
    const racePending = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(raceBook._id), requestedDurationDays: 7 },
    })
    const raceId = racePending.json.borrowRequest._id
    createdBorrowIds.push(raceId)

    const [raceCancelRes, raceApproveRes] = await Promise.all([
      apiJson(`/api/borrow-requests/${raceId}/cancel`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: {},
      }),
      apiJson(`/api/borrow-requests/${raceId}/approve`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      }),
    ])
    assert.deepEqual(
      [raceCancelRes.status, raceApproveRes.status].sort((a, b) => a - b),
      [200, 409],
    )
    const raceDoc = await BorrowRequest.findById(raceId)
    const raceBookAfter = await Resource.findById(raceBook._id)
    if (raceApproveRes.status === 200) {
      assert.equal(raceDoc.status, 'approved')
      assert.equal(raceBookAfter.availabilityStatus, 'borrowed')
    } else {
      assert.equal(raceDoc.status, 'cancelled')
      assert.equal(raceBookAfter.availabilityStatus, 'available')
    }
  })

  test('Handover (Auth, First & Second Confirmations, Due Date, Pickup Notes, and Validation)', async () => {
    // Additional temporary unverified & suspended users (cleaned up via createdUserIds)
    const pwHash = await hashPassword('HandoverAuth123!')
    const unverifiedUser = await User.create({
      fullName: 'API Unverified Student',
      email: `baunv${RUN_ID}.cs23@bitsathy.ac.in`,
      passwordHash: pwHash,
      role: 'student',
      isVerified: false,
      standing: 'Active',
      department: 'Computer Science',
      academicYear: '3rd Year',
    })
    const suspendedUser = await User.create({
      fullName: 'API Suspended Student',
      email: `basusp${RUN_ID}.cs23@bitsathy.ac.in`,
      passwordHash: pwHash,
      role: 'student',
      isVerified: true,
      standing: 'Suspended',
      department: 'Computer Science',
      academicYear: '3rd Year',
    })
    createdUserIds.push(unverifiedUser._id, suspendedUser._id)
    const unverifiedToken = signAccessToken(unverifiedUser)
    const suspendedToken = signAccessToken(suspendedUser)

    // 1. Borrower confirms first (supplies pickupLocationNote) -> owner confirms second (tries overwrite & empty)
    const book1 = await createResourceFixture({
      title: `Handover Borrower First ${RUN_ID}`,
      lendingDurationDays: 14,
    })
    const create1 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(book1._id), requestedDurationDays: 7 },
    })
    const id1 = create1.json.borrowRequest._id
    createdBorrowIds.push(id1)
    await apiJson(`/api/borrow-requests/${id1}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: { approvedDurationDays: 7 },
    })

    // Auth / RBAC / Validation / Spoofing guards
    const unauth = await apiJson(`/api/borrow-requests/${id1}/confirm-handover`, {
      method: 'PATCH',
      body: {},
    })
    assert.equal(unauth.status, 401)

    const mgr = await apiJson(`/api/borrow-requests/${id1}/confirm-handover`, {
      method: 'PATCH',
      token: managerToken,
      body: {},
    })
    assert.equal(mgr.status, 403)
    assert.equal(mgr.json.code, 'FORBIDDEN_ROLE')

    const unverified = await apiJson(
      `/api/borrow-requests/${id1}/confirm-handover`,
      { method: 'PATCH', token: unverifiedToken, body: {} },
    )
    assert.equal(unverified.status, 403)
    assert.equal(unverified.json.code, 'EMAIL_NOT_VERIFIED')

    const suspended = await apiJson(
      `/api/borrow-requests/${id1}/confirm-handover`,
      { method: 'PATCH', token: suspendedToken, body: {} },
    )
    assert.equal(suspended.status, 403)
    assert.equal(suspended.json.code, 'ACCOUNT_SUSPENDED')

    const unrelated = await apiJson(
      `/api/borrow-requests/${id1}/confirm-handover`,
      { method: 'PATCH', token: mathToken, body: {} },
    )
    assert.equal(unrelated.status, 403)
    assert.equal(unrelated.json.code, 'BORROW_ACCESS_DENIED')

    // Reject client-supplied timestamps, status, handover, borrowedAt, dueDate
    for (const badBody of [
      { status: 'active' },
      { borrowedAt: new Date().toISOString() },
      { dueDate: new Date().toISOString() },
      {
        handover: {
          ownerConfirmedAt: new Date().toISOString(),
          borrowerConfirmedAt: new Date().toISOString(),
        },
      },
      { ownerConfirmedAt: new Date().toISOString() },
    ]) {
      const spoofed = await apiJson(
        `/api/borrow-requests/${id1}/confirm-handover`,
        { method: 'PATCH', token: borrowerOneToken, body: badBody },
      )
      assert.equal(spoofed.status, 400)
    }

    // Borrower confirms FIRST with pickupLocationNote
    const firstBorrower = await apiJson(
      `/api/borrow-requests/${id1}/confirm-handover`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { pickupLocationNote: 'Library Ground Floor Desk' },
      },
    )
    assert.equal(firstBorrower.status, 200)
    assert.equal(firstBorrower.json.borrowRequest.status, 'approved')
    assert.equal(
      firstBorrower.json.borrowRequest.displayStatus,
      'handover_pending',
    )
    assert.ok(firstBorrower.json.borrowRequest.handover.borrowerConfirmedAt)
    assert.equal(
      firstBorrower.json.borrowRequest.handover.ownerConfirmedAt,
      null,
    )
    assert.equal(
      firstBorrower.json.borrowRequest.handover.pickupLocationNote,
      'Library Ground Floor Desk',
    )
    assert.equal(firstBorrower.json.borrowRequest.borrowedAt, null)
    assert.equal(firstBorrower.json.borrowRequest.dueDate, null)
    assert.equal((await Resource.findById(book1._id)).availabilityStatus, 'borrowed')

    // Duplicate borrower confirmation returns 409 HANDOVER_ALREADY_CONFIRMED without mutating timestamps
    const origBorrowerTs =
      firstBorrower.json.borrowRequest.handover.borrowerConfirmedAt
    const dupBorrower = await apiJson(
      `/api/borrow-requests/${id1}/confirm-handover`,
      { method: 'PATCH', token: borrowerOneToken, body: {} },
    )
    assert.equal(dupBorrower.status, 409)
    assert.equal(dupBorrower.json.code, 'HANDOVER_ALREADY_CONFIRMED')
    const afterDupDoc = await BorrowRequest.findById(id1)
    assert.equal(
      afterDupDoc.handover.borrowerConfirmedAt.toISOString(),
      origBorrowerTs,
    )
    assert.equal(afterDupDoc.handover.ownerConfirmedAt, null)
    assert.equal(afterDupDoc.borrowedAt, null)
    assert.equal(afterDupDoc.dueDate, null)

    // Owner confirms SECOND and tries to overwrite pickupLocationNote -> existing note retained, status -> active
    const secondOwner = await apiJson(
      `/api/borrow-requests/${id1}/confirm-handover`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { pickupLocationNote: 'Should Not Overwrite Existing Note' },
      },
    )
    assert.equal(secondOwner.status, 200)
    assert.equal(secondOwner.json.borrowRequest.status, 'active')
    assert.equal(secondOwner.json.borrowRequest.displayStatus, 'active')
    assert.ok(secondOwner.json.borrowRequest.handover.ownerConfirmedAt)
    assert.equal(
      secondOwner.json.borrowRequest.handover.borrowerConfirmedAt,
      origBorrowerTs,
    )
    assert.equal(
      secondOwner.json.borrowRequest.handover.pickupLocationNote,
      'Library Ground Floor Desk',
    )
    assert.equal(secondOwner.json.borrowRequest.approvedDurationDays, 7)
    assert.ok(secondOwner.json.borrowRequest.borrowedAt)
    assert.ok(secondOwner.json.borrowRequest.dueDate)
    assert.equal(
      new Date(secondOwner.json.borrowRequest.dueDate).getTime() -
        new Date(secondOwner.json.borrowRequest.borrowedAt).getTime(),
      7 * MS_PER_DAY,
    )
    assert.equal(
      secondOwner.json.borrowRequest.statusHistory.some(
        (entry) => entry.status === 'active',
      ),
      true,
    )
    assert.equal((await Resource.findById(book1._id)).availabilityStatus, 'borrowed')

    // Active request cannot enter handover again -> 409 INVALID_STATUS_TRANSITION
    const repeatActive = await apiJson(
      `/api/borrow-requests/${id1}/confirm-handover`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(repeatActive.status, 409)
    assert.equal(repeatActive.json.code, 'INVALID_STATUS_TRANSITION')

    // 2. Owner confirms FIRST (with note) -> Restricted borrower confirms SECOND (empty body preserves note)
    const book2 = await createResourceFixture({
      title: `Handover Owner First Restricted ${RUN_ID}`,
      lendingDurationDays: 21,
    })
    const reqRestricted = await BorrowRequest.create({
      resourceId: book2._id,
      borrowerId: restrictedStudent._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 14,
      approvedDurationDays: 14,
      status: 'approved',
    })
    createdBorrowIds.push(reqRestricted._id)
    await Resource.updateOne(
      { _id: book2._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    // Restricted owner can confirm first
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Restricted' } })
    const firstOwner = await apiJson(
      `/api/borrow-requests/${reqRestricted._id}/confirm-handover`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { pickupLocationNote: 'CS Department Room 204' },
      },
    )
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Active' } })

    assert.equal(firstOwner.status, 200)
    assert.equal(firstOwner.json.borrowRequest.status, 'approved')
    assert.equal(
      firstOwner.json.borrowRequest.displayStatus,
      'handover_pending',
    )
    assert.ok(firstOwner.json.borrowRequest.handover.ownerConfirmedAt)
    assert.equal(
      firstOwner.json.borrowRequest.handover.borrowerConfirmedAt,
      null,
    )
    assert.equal(firstOwner.json.borrowRequest.borrowedAt, null)
    assert.equal(firstOwner.json.borrowRequest.dueDate, null)

    // Owner duplicate confirmation returns 409 HANDOVER_ALREADY_CONFIRMED
    const dupOwner = await apiJson(
      `/api/borrow-requests/${reqRestricted._id}/confirm-handover`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(dupOwner.status, 409)
    assert.equal(dupOwner.json.code, 'HANDOVER_ALREADY_CONFIRMED')

    // Restricted borrower confirms SECOND with empty payload -> note preserved & dueDate = borrowedAt + 14d
    const secondBorrower = await apiJson(
      `/api/borrow-requests/${reqRestricted._id}/confirm-handover`,
      { method: 'PATCH', token: restrictedToken, body: {} },
    )
    assert.equal(secondBorrower.status, 200)
    assert.equal(secondBorrower.json.borrowRequest.status, 'active')
    assert.equal(
      secondBorrower.json.borrowRequest.handover.pickupLocationNote,
      'CS Department Room 204',
    )
    assert.equal(secondBorrower.json.borrowRequest.approvedDurationDays, 14)
    assert.equal(
      new Date(secondBorrower.json.borrowRequest.dueDate).getTime() -
        new Date(secondBorrower.json.borrowRequest.borrowedAt).getTime(),
      14 * MS_PER_DAY,
    )

    // Pending, rejected, cancelled, and return_requested cannot confirm handover -> 409
    const bookInvalid = await createResourceFixture({
      title: `Handover Invalid Statuses ${RUN_ID}`,
    })
    const bookInvalidReturn = await createResourceFixture({
      title: `Handover Invalid ReturnRequested ${RUN_ID}`,
    })
    for (const badStatus of ['pending', 'rejected', 'cancelled', 'return_requested']) {
      const targetBook =
        badStatus === 'return_requested' ? bookInvalidReturn : bookInvalid
      const invalidDoc = await BorrowRequest.create({
        resourceId: targetBook._id,
        borrowerId: borrowerOne._id,
        ownerId: ownerUser._id,
        requestedDurationDays: 7,
        ...(badStatus === 'return_requested' ? { approvedDurationDays: 7 } : {}),
        status: badStatus,
      })
      createdBorrowIds.push(invalidDoc._id)
      const resBad = await apiJson(
        `/api/borrow-requests/${invalidDoc._id}/confirm-handover`,
        { method: 'PATCH', token: borrowerOneToken, body: {} },
      )
      assert.equal(resBad.status, 409)
      assert.equal(resBad.json.code, 'INVALID_STATUS_TRANSITION')
    }
  })

  test('Handover (Transaction Rollback, Simultaneous Confirmations, Duplicate Race, and Cancel vs Handover Race)', async () => {
    // 1. Transaction rollback leaves zero partial confirmation
    const txBook = await createResourceFixture({
      title: `Handover Tx Rollback ${RUN_ID}`,
    })
    const txReq = await BorrowRequest.create({
      resourceId: txBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
    })
    createdBorrowIds.push(txReq._id)
    await Resource.updateOne(
      { _id: txBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    await assert.rejects(
      async () =>
        confirmBorrowHandover({
          user: ownerUser,
          borrowRequestId: String(txReq._id),
          body: { pickupLocationNote: 'Rolled back note' },
          afterHandoverHook: async () => {
            throw new Error('Simulated crash during handover transaction')
          },
        }),
      /Simulated crash/,
    )
    const afterTxFail = await BorrowRequest.findById(txReq._id)
    assert.equal(afterTxFail.status, 'approved')
    assert.equal(afterTxFail.handover.ownerConfirmedAt, null)
    assert.equal(afterTxFail.handover.borrowerConfirmedAt, null)
    assert.equal(afterTxFail.handover.pickupLocationNote, '')
    assert.equal(afterTxFail.borrowedAt, null)

    // 2. Concurrent duplicate confirmation from same participant -> [200, 409]
    const [sameA, sameB] = await Promise.all([
      apiJson(`/api/borrow-requests/${txReq._id}/confirm-handover`, {
        method: 'PATCH',
        token: ownerToken,
        body: { pickupLocationNote: 'Gate A' },
      }),
      apiJson(`/api/borrow-requests/${txReq._id}/confirm-handover`, {
        method: 'PATCH',
        token: ownerToken,
        body: { pickupLocationNote: 'Gate B' },
      }),
    ])
    assert.deepEqual([sameA.status, sameB.status].sort((a, b) => a - b), [200, 409])
    assert.equal((await BorrowRequest.findById(txReq._id)).status, 'approved')

    // 3. Simultaneous borrower + owner confirmations -> both preserved, 1 active transition, 1 dueDate
    const simBook = await createResourceFixture({
      title: `Handover Simultaneous Race ${RUN_ID}`,
      lendingDurationDays: 21,
    })
    const simReq = await BorrowRequest.create({
      resourceId: simBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 21,
      approvedDurationDays: 21,
      status: 'approved',
    })
    createdBorrowIds.push(simReq._id)
    await Resource.updateOne(
      { _id: simBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    const [simOwnerRes, simBorrowerRes] = await Promise.all([
      apiJson(`/api/borrow-requests/${simReq._id}/confirm-handover`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      }),
      apiJson(`/api/borrow-requests/${simReq._id}/confirm-handover`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: {},
      }),
    ])
    assert.equal(simOwnerRes.status, 200)
    assert.equal(simBorrowerRes.status, 200)

    const simAfter = await BorrowRequest.findById(simReq._id)
    assert.equal(simAfter.status, 'active')
    assert.ok(simAfter.handover.ownerConfirmedAt instanceof Date)
    assert.ok(simAfter.handover.borrowerConfirmedAt instanceof Date)
    assert.ok(simAfter.borrowedAt instanceof Date)
    assert.ok(simAfter.dueDate instanceof Date)
    assert.equal(
      simAfter.dueDate.getTime() - simAfter.borrowedAt.getTime(),
      21 * MS_PER_DAY,
    )
    assert.equal(
      simAfter.statusHistory.filter((entry) => entry.status === 'active').length,
      1,
    )

    // 4. Cancel vs Handover Activation race (owner already confirmed; borrower confirms while owner cancels)
    const raceBook = await createResourceFixture({
      title: `Cancel vs Handover Activation Race ${RUN_ID}`,
    })
    const raceReq = await BorrowRequest.create({
      resourceId: raceBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
      handover: { ownerConfirmedAt: new Date() },
    })
    createdBorrowIds.push(raceReq._id)
    await Resource.updateOne(
      { _id: raceBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    const [raceCancel, raceActivate] = await Promise.all([
      apiJson(`/api/borrow-requests/${raceReq._id}/cancel`, {
        method: 'PATCH',
        token: ownerToken,
        body: { reason: 'Owner cancelled right at handover.' },
      }),
      apiJson(`/api/borrow-requests/${raceReq._id}/confirm-handover`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: {},
      }),
    ])
    assert.deepEqual(
      [raceCancel.status, raceActivate.status].sort((a, b) => a - b),
      [200, 409],
    )

    const raceDocAfter = await BorrowRequest.findById(raceReq._id)
    const raceBookAfter = await Resource.findById(raceBook._id)
    if (raceActivate.status === 200) {
      assert.equal(raceDocAfter.status, 'active')
      assert.equal(raceBookAfter.availabilityStatus, 'borrowed')
      assert.equal(raceDocAfter.cancellation.cancelledAt, null)
    } else {
      assert.equal(raceDocAfter.status, 'cancelled')
      assert.equal(raceBookAfter.availabilityStatus, 'available')
      assert.equal(raceDocAfter.borrowedAt, null)
    }
  })

  test('Return Initiation: borrower from active, note handling, resource stays borrowed, auth/RBAC/restricted, duplicates, and invalid states', async () => {
    const book = await createResourceFixture({
      title: `Return Init Book ${RUN_ID}`,
    })
    const borrowedAt = new Date('2026-12-20T10:00:00.000Z')
    const dueDate = new Date('2027-01-03T10:00:00.000Z')
    const activeDoc = await BorrowRequest.create({
      resourceId: book._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 14,
      approvedDurationDays: 14,
      status: 'active',
      handover: {
        ownerConfirmedAt: borrowedAt,
        borrowerConfirmedAt: borrowedAt,
      },
      borrowedAt,
      dueDate,
    })
    createdBorrowIds.push(activeDoc._id)
    await Resource.updateOne(
      { _id: book._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    // Auth / RBAC / Validation / Participant guards
    const unauth = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/return-request`,
      { method: 'PATCH', body: {} },
    )
    assert.equal(unauth.status, 401)

    const mgr = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/return-request`,
      { method: 'PATCH', token: managerToken, body: {} },
    )
    assert.equal(mgr.status, 403)
    assert.equal(mgr.json.code, 'FORBIDDEN_ROLE')

    const ownerAttempt = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/return-request`,
      { method: 'PATCH', token: ownerToken, body: { note: 'Owner cannot init' } },
    )
    assert.equal(ownerAttempt.status, 403)
    assert.equal(ownerAttempt.json.code, 'NOT_BORROW_BORROWER')

    const unrelatedAttempt = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/return-request`,
      { method: 'PATCH', token: mathToken, body: {} },
    )
    assert.equal(unrelatedAttempt.status, 403)
    assert.equal(unrelatedAttempt.json.code, 'BORROW_ACCESS_DENIED')

    const badId = await apiJson('/api/borrow-requests/bad-id/return-request', {
      method: 'PATCH',
      token: borrowerOneToken,
      body: {},
    })
    assert.equal(badId.status, 400)

    const badPayload = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/return-request`,
      { method: 'PATCH', token: borrowerOneToken, body: { status: 'returned' } },
    )
    assert.equal(badPayload.status, 400)

    // Borrower initiates return with note -> return_requested, Resource stays borrowed
    const initRes = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/return-request`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { note: 'Left textbook with lab attendant.' },
      },
    )
    assert.equal(initRes.status, 200)
    assert.equal(initRes.json.borrowRequest.status, 'return_requested')
    assert.ok(initRes.json.borrowRequest.returnInfo.initiatedAt)
    assert.equal(
      initRes.json.borrowRequest.returnInfo.initiatedBy,
      String(borrowerOne._id),
    )
    assert.equal(
      initRes.json.borrowRequest.returnInfo.borrowerNote,
      'Left textbook with lab attendant.',
    )
    assert.equal(initRes.json.borrowRequest.actualReturnedAt, null)
    assert.equal(initRes.json.borrowRequest.returnInfo.confirmedAt, null)
    assert.equal(initRes.json.borrowRequest.returnInfo.confirmedBy, null)
    assert.equal(initRes.json.borrowRequest.returnInfo.condition, null)
    assert.equal(initRes.json.borrowRequest.returnInfo.punctuality, null)
    assert.equal(
      initRes.json.borrowRequest.borrowedAt,
      borrowedAt.toISOString(),
    )
    assert.equal(initRes.json.borrowRequest.dueDate, dueDate.toISOString())
    assert.equal(
      initRes.json.borrowRequest.statusHistory.some(
        (entry) => entry.status === 'return_requested',
      ),
      true,
    )
    assert.equal((await Resource.findById(book._id)).availabilityStatus, 'borrowed')

    // Duplicate return initiation returns 409 INVALID_STATUS_TRANSITION
    const dupInit = await apiJson(
      `/api/borrow-requests/${activeDoc._id}/return-request`,
      { method: 'PATCH', token: borrowerOneToken, body: {} },
    )
    assert.equal(dupInit.status, 409)
    assert.equal(dupInit.json.code, 'INVALID_STATUS_TRANSITION')

    // Restricted borrower can initiate return on existing active borrowing (empty note preserves '')
    const restrBook = await createResourceFixture({
      title: `Return Init Restricted Book ${RUN_ID}`,
    })
    const restrActive = await BorrowRequest.create({
      resourceId: restrBook._id,
      borrowerId: restrictedStudent._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'active',
      borrowedAt,
      dueDate,
    })
    createdBorrowIds.push(restrActive._id)

    const restrInit = await apiJson(
      `/api/borrow-requests/${restrActive._id}/return-request`,
      { method: 'PATCH', token: restrictedToken, body: { note: '   ' } },
    )
    assert.equal(restrInit.status, 200)
    assert.equal(restrInit.json.borrowRequest.status, 'return_requested')
    assert.equal(restrInit.json.borrowRequest.returnInfo.borrowerNote, '')

    // Pending, approved, rejected, cancelled, and returned cannot initiate return -> 409
    const badStatusBook = await createResourceFixture({
      title: `Return Init Bad Statuses ${RUN_ID}`,
    })
    const badApprovedBook = await createResourceFixture({
      title: `Return Init Bad Approved ${RUN_ID}`,
    })
    for (const badStatus of ['pending', 'approved', 'rejected', 'cancelled', 'returned']) {
      const targetRes = badStatus === 'approved' ? badApprovedBook : badStatusBook
      const doc = await BorrowRequest.create({
        resourceId: targetRes._id,
        borrowerId: borrowerOne._id,
        ownerId: ownerUser._id,
        requestedDurationDays: 7,
        ...(badStatus !== 'pending' ? { approvedDurationDays: 7 } : {}),
        status: badStatus,
      })
      createdBorrowIds.push(doc._id)
      const attempt = await apiJson(`/api/borrow-requests/${doc._id}/return-request`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: {},
      })
      assert.equal(attempt.status, 409)
      assert.equal(attempt.json.code, 'INVALID_STATUS_TRANSITION')
    }
  })

  test('Return Confirmation & Overdue: owner auth/restricted, metadata/history, deterministic overdue boundary, punctuality independence, and security', async () => {
    const handoverAt = new Date('2026-12-01T10:00:00.000Z')
    const futureDue = new Date('2099-01-15T10:00:00.000Z')
    const pastDue = new Date('2020-01-15T10:00:00.000Z')
    const exactBoundaryDue = new Date('2026-12-15T12:00:00.000Z')

    // 1. Confirmation BEFORE dueDate -> wasOverdue = false; security & permission checks
    const bookBefore = await createResourceFixture({
      title: `Return Confirm Before Due ${RUN_ID}`,
    })
    const reqBefore = await BorrowRequest.create({
      resourceId: bookBefore._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 14,
      approvedDurationDays: 14,
      status: 'return_requested',
      handover: {
        ownerConfirmedAt: handoverAt,
        borrowerConfirmedAt: handoverAt,
        pickupLocationNote: 'Main Gate',
      },
      borrowedAt: handoverAt,
      dueDate: futureDue,
      returnInfo: {
        initiatedAt: new Date('2026-12-10T10:00:00.000Z'),
        initiatedBy: borrowerOne._id,
        borrowerNote: 'Returning early',
      },
    })
    createdBorrowIds.push(reqBefore._id)
    await Resource.updateOne(
      { _id: bookBefore._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    // Unauth, manager, borrower, unrelated, bad ID, invalid payloads & forbidden fields
    const unauth = await apiJson(
      `/api/borrow-requests/${reqBefore._id}/confirm-return`,
      {
        method: 'PATCH',
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(unauth.status, 401)

    const mgr = await apiJson(
      `/api/borrow-requests/${reqBefore._id}/confirm-return`,
      {
        method: 'PATCH',
        token: managerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(mgr.status, 403)
    assert.equal(mgr.json.code, 'FORBIDDEN_ROLE')

    const borrowerConfirm = await apiJson(
      `/api/borrow-requests/${reqBefore._id}/confirm-return`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(borrowerConfirm.status, 403)
    assert.equal(borrowerConfirm.json.code, 'NOT_RESOURCE_OWNER')

    const unrelatedConfirm = await apiJson(
      `/api/borrow-requests/${reqBefore._id}/confirm-return`,
      {
        method: 'PATCH',
        token: mathToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(unrelatedConfirm.status, 403)
    assert.equal(unrelatedConfirm.json.code, 'BORROW_ACCESS_DENIED')

    const badId = await apiJson('/api/borrow-requests/bad-id/confirm-return', {
      method: 'PATCH',
      token: ownerToken,
      body: { condition: 'Good', punctuality: 'On-time' },
    })
    assert.equal(badId.status, 400)

    for (const invalidBody of [
      {},
      { condition: 'Mint', punctuality: 'On-time' },
      { condition: 'Good', punctuality: 'Way too late' },
      { condition: 'Good', punctuality: 'On-time', actualReturnedAt: new Date().toISOString() },
      { condition: 'Good', punctuality: 'On-time', wasOverdue: false },
      { condition: 'Good', punctuality: 'On-time', confirmedAt: new Date().toISOString() },
      { condition: 'Good', punctuality: 'On-time', confirmedBy: String(ownerUser._id) },
      { condition: 'Good', punctuality: 'On-time', status: 'returned' },
      { condition: 'Good', punctuality: 'On-time', availabilityStatus: 'available' },
    ]) {
      const rejectedPayload = await apiJson(
        `/api/borrow-requests/${reqBefore._id}/confirm-return`,
        { method: 'PATCH', token: ownerToken, body: invalidBody },
      )
      assert.equal(rejectedPayload.status, 400)
    }

    // Valid confirmation before dueDate -> wasOverdue = false, preserves handover & initiated metadata
    const confirmBefore = await apiJson(
      `/api/borrow-requests/${reqBefore._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: {
          condition: 'Excellent',
          punctuality: 'On-time',
          ownerNote: 'Verified clean pages and cover.',
        },
      },
    )
    assert.equal(confirmBefore.status, 200)
    assert.equal(confirmBefore.json.borrowRequest.status, 'returned')
    assert.equal(confirmBefore.json.borrowRequest.wasOverdue, false)
    assert.equal(confirmBefore.json.borrowRequest.isOverdue, false)
    assert.equal(
      confirmBefore.json.borrowRequest.returnInfo.condition,
      'Excellent',
    )
    assert.equal(
      confirmBefore.json.borrowRequest.returnInfo.punctuality,
      'On-time',
    )
    assert.equal(
      confirmBefore.json.borrowRequest.returnInfo.ownerNote,
      'Verified clean pages and cover.',
    )
    assert.ok(confirmBefore.json.borrowRequest.actualReturnedAt)
    assert.equal(
      confirmBefore.json.borrowRequest.returnInfo.confirmedAt,
      confirmBefore.json.borrowRequest.actualReturnedAt,
    )
    assert.equal(
      confirmBefore.json.borrowRequest.returnInfo.confirmedBy,
      String(ownerUser._id),
    )
    assert.equal(
      confirmBefore.json.borrowRequest.borrowedAt,
      handoverAt.toISOString(),
    )
    assert.equal(confirmBefore.json.borrowRequest.dueDate, futureDue.toISOString())
    assert.equal(confirmBefore.json.borrowRequest.approvedDurationDays, 14)
    assert.equal(
      confirmBefore.json.borrowRequest.handover.pickupLocationNote,
      'Main Gate',
    )
    assert.equal(
      confirmBefore.json.borrowRequest.returnInfo.borrowerNote,
      'Returning early',
    )
    assert.equal(
      confirmBefore.json.borrowRequest.statusHistory.filter(
        (entry) => entry.status === 'returned',
      ).length,
      1,
    )

    // Duplicate owner confirmation returns 409 INVALID_STATUS_TRANSITION
    const repeatConfirm = await apiJson(
      `/api/borrow-requests/${reqBefore._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(repeatConfirm.status, 409)
    assert.equal(repeatConfirm.json.code, 'INVALID_STATUS_TRANSITION')

    // 2. Active request WITHOUT return initiation cannot be confirmed -> 409
    const bookNotInit = await createResourceFixture({
      title: `Return Confirm Not Initiated ${RUN_ID}`,
    })
    const activeOnly = await BorrowRequest.create({
      resourceId: bookNotInit._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'active',
      borrowedAt: handoverAt,
      dueDate: futureDue,
    })
    createdBorrowIds.push(activeOnly._id)
    const activeConfirmAttempt = await apiJson(
      `/api/borrow-requests/${activeOnly._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(activeConfirmAttempt.status, 409)
    assert.equal(activeConfirmAttempt.json.code, 'INVALID_STATUS_TRANSITION')

    // 3. Confirmation AFTER dueDate + Restricted owner + punctuality independent ('Late with approved extension')
    const bookAfter = await createResourceFixture({
      title: `Return Confirm Overdue Restricted Owner ${RUN_ID}`,
    })
    const reqAfter = await BorrowRequest.create({
      resourceId: bookAfter._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'return_requested',
      borrowedAt: new Date('2020-01-01T10:00:00.000Z'),
      dueDate: pastDue,
      returnInfo: {
        initiatedAt: new Date('2020-01-16T10:00:00.000Z'),
        initiatedBy: borrowerOne._id,
      },
    })
    createdBorrowIds.push(reqAfter._id)
    await Resource.updateOne(
      { _id: bookAfter._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Restricted' } })
    const confirmOverdue = await apiJson(
      `/api/borrow-requests/${reqAfter._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: {
          condition: 'Good',
          punctuality: 'Late with approved extension',
        },
      },
    )
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Active' } })

    assert.equal(confirmOverdue.status, 200)
    assert.equal(confirmOverdue.json.borrowRequest.status, 'returned')
    assert.equal(confirmOverdue.json.borrowRequest.wasOverdue, true)
    assert.equal(
      confirmOverdue.json.borrowRequest.returnInfo.punctuality,
      'Late with approved extension',
    )
    // Verify frozen wasOverdue does not drift even when queried later
    const fetchedOverdue = await apiJson(`/api/borrow-requests/${reqAfter._id}`, {
      token: ownerToken,
    })
    assert.equal(fetchedOverdue.json.borrowRequest.wasOverdue, true)
    assert.equal(fetchedOverdue.json.borrowRequest.isOverdue, false)

    // 4. Exact boundary dueDate === confirmedAt produces wasOverdue = false
    const bookBoundary = await createResourceFixture({
      title: `Return Confirm Exact Boundary ${RUN_ID}`,
    })
    const reqBoundary = await BorrowRequest.create({
      resourceId: bookBoundary._id,
      borrowerId: borrowerTwo._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 14,
      approvedDurationDays: 14,
      status: 'return_requested',
      borrowedAt: handoverAt,
      dueDate: exactBoundaryDue,
      returnInfo: {
        initiatedAt: new Date('2026-12-15T11:00:00.000Z'),
        initiatedBy: borrowerTwo._id,
      },
    })
    createdBorrowIds.push(reqBoundary._id)
    await Resource.updateOne(
      { _id: bookBoundary._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    const boundaryRes = await confirmBorrowReturn({
      user: ownerUser,
      borrowRequestId: String(reqBoundary._id),
      body: { condition: 'Good', punctuality: 'On-time' },
      nowOverride: exactBoundaryDue,
    })
    assert.equal(boundaryRes.status, 'returned')
    assert.equal(boundaryRes.wasOverdue, false)
    assert.equal(boundaryRes.actualReturnedAt.toISOString(), exactBoundaryDue.toISOString())
  })

  test('Return Resource Restoration, Missing Resource, Transaction Rollback, and Concurrent Confirmations', async () => {
    const baseTime = new Date('2026-12-01T10:00:00.000Z')
    const dueFuture = new Date('2099-01-01T10:00:00.000Z')

    async function setupReturnRequested({
      resourceOverrides = {},
      availabilityStatus = 'borrowed',
      borrower = borrowerOne,
    }) {
      const resDoc = await createResourceFixture({
        title: `Return Restore ${Date.now()} ${RUN_ID}`,
        description: 'Unchanged resource description for return restoration check.',
        ...resourceOverrides,
      })
      await Resource.updateOne(
        { _id: resDoc._id },
        { $set: { availabilityStatus } },
      )
      const borrowDoc = await BorrowRequest.create({
        resourceId: resDoc._id,
        borrowerId: borrower._id,
        ownerId: ownerUser._id,
        requestedDurationDays: 7,
        approvedDurationDays: 7,
        status: 'return_requested',
        borrowedAt: baseTime,
        dueDate: dueFuture,
        returnInfo: {
          initiatedAt: new Date('2026-12-02T10:00:00.000Z'),
          initiatedBy: borrower._id,
        },
      })
      createdBorrowIds.push(borrowDoc._id)
      return { resDoc, borrowDoc }
    }

    // 31. Excellent + published + borrowed -> available + preserves unrelated Resource fields
    const caseExcellent = await setupReturnRequested({ availabilityStatus: 'borrowed' })
    const resEx = await apiJson(
      `/api/borrow-requests/${caseExcellent.borrowDoc._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Excellent', punctuality: 'On-time' },
      },
    )
    assert.equal(resEx.status, 200)
    const afterEx = await Resource.findById(caseExcellent.resDoc._id)
    assert.equal(afterEx.availabilityStatus, 'available')
    assert.equal(
      afterEx.description,
      'Unchanged resource description for return restoration check.',
    )

    // 32. Good + published + due_soon -> available
    const caseDueSoon = await setupReturnRequested({ availabilityStatus: 'due_soon' })
    const resDue = await apiJson(
      `/api/borrow-requests/${caseDueSoon.borrowDoc._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(resDue.status, 200)
    assert.equal(
      (await Resource.findById(caseDueSoon.resDoc._id)).availabilityStatus,
      'available',
    )

    // 33. Excellent + unpublished (pending_review) -> unavailable
    const caseUnpub = await setupReturnRequested({
      resourceOverrides: { moderationStatus: 'pending_review' },
      availabilityStatus: 'borrowed',
    })
    await apiJson(`/api/borrow-requests/${caseUnpub.borrowDoc._id}/confirm-return`, {
      method: 'PATCH',
      token: ownerToken,
      body: { condition: 'Excellent', punctuality: 'On-time' },
    })
    assert.equal(
      (await Resource.findById(caseUnpub.resDoc._id)).availabilityStatus,
      'unavailable',
    )

    // 34. Good + removed -> unavailable
    const caseRemoved = await setupReturnRequested({
      resourceOverrides: { moderationStatus: 'removed' },
      availabilityStatus: 'borrowed',
    })
    await apiJson(
      `/api/borrow-requests/${caseRemoved.borrowDoc._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(
      (await Resource.findById(caseRemoved.resDoc._id)).availabilityStatus,
      'unavailable',
    )

    // 35. Damaged -> unavailable
    const caseDamaged = await setupReturnRequested({ availabilityStatus: 'borrowed' })
    await apiJson(
      `/api/borrow-requests/${caseDamaged.borrowDoc._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: {
          condition: 'Damaged',
          punctuality: 'On-time',
          ownerNote: 'Binding torn.',
        },
      },
    )
    assert.equal(
      (await Resource.findById(caseDamaged.resDoc._id)).availabilityStatus,
      'unavailable',
    )

    // 36. Lost -> unavailable
    const caseLost = await setupReturnRequested({ availabilityStatus: 'borrowed' })
    await apiJson(`/api/borrow-requests/${caseLost.borrowDoc._id}/confirm-return`, {
      method: 'PATCH',
      token: ownerToken,
      body: { condition: 'Lost', punctuality: 'Late without approved extension' },
    })
    assert.equal(
      (await Resource.findById(caseLost.resDoc._id)).availabilityStatus,
      'unavailable',
    )

    // 37. Already unavailable Resource remains unavailable for Excellent/Good
    const caseAlreadyUnavail = await setupReturnRequested({
      availabilityStatus: 'unavailable',
    })
    await apiJson(
      `/api/borrow-requests/${caseAlreadyUnavail.borrowDoc._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(
      (await Resource.findById(caseAlreadyUnavail.resDoc._id)).availabilityStatus,
      'unavailable',
    )

    // 38. Another open hold prevents restoration
    const caseHeld = await setupReturnRequested({ availabilityStatus: 'borrowed' })
    const heldConfirm = await confirmBorrowReturn({
      user: ownerUser,
      borrowRequestId: String(caseHeld.borrowDoc._id),
      body: { condition: 'Good', punctuality: 'On-time' },
      checkOpenHold: async () => true,
    })
    assert.equal(heldConfirm.status, 'returned')
    assert.equal(
      (await Resource.findById(caseHeld.resDoc._id)).availabilityStatus,
      'borrowed',
    )

    // 40. Missing Resource is handled cleanly without partial return state
    const caseMissingRes = await setupReturnRequested({ availabilityStatus: 'borrowed' })
    await Resource.deleteOne({ _id: caseMissingRes.resDoc._id })
    const missingResConfirm = await apiJson(
      `/api/borrow-requests/${caseMissingRes.borrowDoc._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    assert.equal(missingResConfirm.status, 200)
    assert.equal(missingResConfirm.json.borrowRequest.status, 'returned')
    assert.equal(await Resource.findById(caseMissingRes.resDoc._id), null)

    // 51 & 52. Transaction rollback rolls back BOTH BorrowRequest and Resource changes
    const caseRollback = await setupReturnRequested({ availabilityStatus: 'borrowed' })
    await assert.rejects(
      async () =>
        confirmBorrowReturn({
          user: ownerUser,
          borrowRequestId: String(caseRollback.borrowDoc._id),
          body: { condition: 'Good', punctuality: 'On-time' },
          afterReturnHook: async () => {
            throw new Error('Simulated crash during return transaction')
          },
        }),
      /Simulated crash/,
    )
    const rolledReq = await BorrowRequest.findById(caseRollback.borrowDoc._id)
    const rolledBook = await Resource.findById(caseRollback.resDoc._id)
    assert.equal(rolledReq.status, 'return_requested')
    assert.equal(rolledReq.actualReturnedAt, null)
    assert.equal(rolledReq.returnInfo.confirmedAt, null)
    assert.equal(rolledBook.availabilityStatus, 'borrowed')

    // 53, 54, 55. Concurrent duplicate owner confirmations -> [200, 409] & 1 'returned' history entry
    const [concA, concB] = await Promise.all([
      apiJson(`/api/borrow-requests/${caseRollback.borrowDoc._id}/confirm-return`, {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      }),
      apiJson(`/api/borrow-requests/${caseRollback.borrowDoc._id}/confirm-return`, {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Excellent', punctuality: 'On-time' },
      }),
    ])
    assert.deepEqual([concA.status, concB.status].sort((a, b) => a - b), [200, 409])
    const finalReq = await BorrowRequest.findById(caseRollback.borrowDoc._id)
    assert.equal(finalReq.status, 'returned')
    assert.equal(
      finalReq.statusHistory.filter((entry) => entry.status === 'returned').length,
      1,
    )
    assert.equal(
      (await Resource.findById(caseRollback.resDoc._id)).availabilityStatus,
      'available',
    )
  })
})
