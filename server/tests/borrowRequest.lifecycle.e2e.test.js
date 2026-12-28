import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'
import BorrowRequest, {
  BORROW_HOLD_STATUSES,
  BORROW_OPEN_STATUSES,
  BORROW_STATUSES,
} from '../src/models/BorrowRequest.js'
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

const RUN_ID = `bre2e${Date.now().toString().slice(-6)}`
const OWNER_EMAIL = `e2eowner${RUN_ID}.cs23@bitsathy.ac.in`
const BORROWER1_EMAIL = `e2eb1${RUN_ID}.cs23@bitsathy.ac.in`
const BORROWER2_EMAIL = `e2eb2${RUN_ID}.cs23@bitsathy.ac.in`
const MATH_STUDENT_EMAIL = `e2emath${RUN_ID}.ma23@bitsathy.ac.in`
const RESTRICTED_STUDENT_EMAIL = `e2erestr${RUN_ID}.cs23@bitsathy.ac.in`

let server
let baseUrl

let ownerUser
let borrowerOne
let borrowerTwo
let mathStudent
let restrictedStudent

let ownerToken
let borrowerOneToken
let borrowerTwoToken
let mathToken
let restrictedToken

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

async function createPhysicalResourceFixture(overrides = {}) {
  const doc = await Resource.create({
    ownerId: ownerUser._id,
    title: `E2E Textbook ${Date.now()} ${RUN_ID}`,
    description:
      'Complete lifecycle integration fixture for physical campus resource borrowing.',
    format: 'physical',
    resourceType: 'Physical Textbook',
    department: 'Computer Science',
    subject: 'Algorithms',
    courseCode: 'CS 301',
    academicYear: '3rd Year',
    authorName: 'Cormen et al.',
    editionOrTerm: '4th Ed.',
    visibility: 'campus',
    integrityAccepted: true,
    condition: 'Excellent / Near-Mint',
    lendingDurationDays: 14,
    availableImmediately: true,
    moderationStatus: 'published',
    ...overrides,
  })
  createdResourceIds.push(doc._id)
  return doc
}

async function assertResourceAndHoldInvariants(resourceId) {
  const resource = await Resource.findById(resourceId)
  const allRequests = await BorrowRequest.find({ resourceId })
  const activeHolds = allRequests.filter((d) =>
    BORROW_HOLD_STATUSES.includes(d.status),
  )
  assert.ok(
    activeHolds.length <= 1,
    `Resource ${resourceId} violated single active hold invariant (${activeHolds.length})`,
  )

  const openPairs = new Set()
  for (const reqDoc of allRequests) {
    if (BORROW_OPEN_STATUSES.includes(reqDoc.status)) {
      const key = `${reqDoc.resourceId}:${reqDoc.borrowerId}`
      assert.equal(
        openPairs.has(key),
        false,
        `Duplicate open borrow request for ${key}`,
      )
      openPairs.add(key)
    }
    assert.ok(reqDoc.statusHistory.length >= 1)
    for (const entry of reqDoc.statusHistory) {
      assert.ok(
        BORROW_STATUSES.includes(entry.status),
        `Invalid statusHistory status: ${entry.status}`,
      )
    }
  }

  if (resource) {
    if (activeHolds.length === 1) {
      assert.equal(resource.availabilityStatus, 'borrowed')
    }
  }
  return { resource, allRequests, activeHolds }
}

before(async () => {
  assert.equal(process.env.NODE_ENV, 'test')
  await connectDB()
  assert.equal(mongoose.connection.name, 'AccessHub_Test')

  await ensureBorrowIndexes({
    expectedDbName: 'AccessHub_Test',
    manageConnection: false,
  })

  const pwHash = await hashPassword('LifecycleE2E123!')

  ownerUser = await User.create({
    fullName: 'E2E Borrow Owner',
    email: OWNER_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '4th Year',
    phone: '9876543210',
    pickupLocation: 'CS Block Lobby',
  })
  borrowerOne = await User.create({
    fullName: 'E2E Borrower One',
    email: BORROWER1_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })
  borrowerTwo = await User.create({
    fullName: 'E2E Borrower Two',
    email: BORROWER2_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '2nd Year',
  })
  mathStudent = await User.create({
    fullName: 'E2E Math Student',
    email: MATH_STUDENT_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Mathematics',
    academicYear: '2nd Year',
  })
  restrictedStudent = await User.create({
    fullName: 'E2E Restricted Student',
    email: RESTRICTED_STUDENT_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Restricted',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })

  createdUserIds.push(
    ownerUser._id,
    borrowerOne._id,
    borrowerTwo._id,
    mathStudent._id,
    restrictedStudent._id,
  )

  ownerToken = signAccessToken(ownerUser)
  borrowerOneToken = signAccessToken(borrowerOne)
  borrowerTwoToken = signAccessToken(borrowerTwo)
  mathToken = signAccessToken(mathStudent)
  restrictedToken = signAccessToken(restrictedStudent)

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
    server.closeAllConnections?.()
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

describe('AccessHub A6.3.4.5 Complete Borrowing Lifecycle Integration & Regression', () => {
  test('Scenario A: Complete end-to-end borrowing lifecycle through return and re-borrowing', async () => {
    // 1. Published, available physical resource
    const book = await createPhysicalResourceFixture({
      title: `Scenario A Full Lifecycle ${RUN_ID}`,
      lendingDurationDays: 14,
    })
    assert.equal(book.moderationStatus, 'published')
    assert.equal(book.availabilityStatus, 'available')

    // 2 & 3. Create pending request -> Resource stays available
    const createRes = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: {
        resourceId: String(book._id),
        requestedDurationDays: 14,
        borrowerMessage: 'Need for mid-term prep.',
      },
    })
    assert.equal(createRes.status, 201)
    const reqId = createRes.json.borrowRequest._id
    createdBorrowIds.push(reqId)
    assert.equal(createRes.json.borrowRequest.status, 'pending')
    assert.equal((await Resource.findById(book._id)).availabilityStatus, 'available')

    // 4 & 5. Approve request (7 days) -> Resource becomes borrowed
    const approveRes = await apiJson(`/api/borrow-requests/${reqId}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: { approvedDurationDays: 7, decisionReason: 'Approved for 7 days.' },
    })
    assert.equal(approveRes.status, 200)
    assert.equal(approveRes.json.borrowRequest.status, 'approved')
    assert.equal(approveRes.json.borrowRequest.approvedDurationDays, 7)
    assert.equal((await Resource.findById(book._id)).availabilityStatus, 'borrowed')

    // 6, 7 & 8. Borrower confirms handover -> status remains approved, displayStatus = handover_pending
    const borrowerHandover = await apiJson(
      `/api/borrow-requests/${reqId}/confirm-handover`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { pickupLocationNote: 'Atrium Locker #4' },
      },
    )
    assert.equal(borrowerHandover.status, 200)
    assert.equal(borrowerHandover.json.borrowRequest.status, 'approved')
    assert.equal(
      borrowerHandover.json.borrowRequest.displayStatus,
      'handover_pending',
    )
    assert.equal(borrowerHandover.json.borrowRequest.borrowedAt, null)

    // 9, 10 & 11. Owner confirms handover -> active, borrowedAt, dueDate = borrowedAt + 7d, duration kept
    const ownerHandover = await apiJson(
      `/api/borrow-requests/${reqId}/confirm-handover`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(ownerHandover.status, 200)
    assert.equal(ownerHandover.json.borrowRequest.status, 'active')
    assert.equal(ownerHandover.json.borrowRequest.approvedDurationDays, 7)
    assert.ok(ownerHandover.json.borrowRequest.borrowedAt)
    assert.ok(ownerHandover.json.borrowRequest.dueDate)
    assert.equal(
      new Date(ownerHandover.json.borrowRequest.dueDate).getTime() -
        new Date(ownerHandover.json.borrowRequest.borrowedAt).getTime(),
      7 * MS_PER_DAY,
    )

    // 12, 13 & 14. Borrower initiates return -> return_requested, Resource stays borrowed
    const returnInit = await apiJson(
      `/api/borrow-requests/${reqId}/return-request`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { note: 'Returning in clean condition.' },
      },
    )
    assert.equal(returnInit.status, 200)
    assert.equal(returnInit.json.borrowRequest.status, 'return_requested')
    assert.equal((await Resource.findById(book._id)).availabilityStatus, 'borrowed')

    // 15, 16, 17 & 18. Owner confirms return (Good) -> returned, actualReturnedAt, wasOverdue=false, Resource=available
    const confirmReturn = await apiJson(
      `/api/borrow-requests/${reqId}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: {
          condition: 'Good',
          punctuality: 'On-time',
          ownerNote: 'Verified returned on time.',
        },
      },
    )
    assert.equal(confirmReturn.status, 200)
    assert.equal(confirmReturn.json.borrowRequest.status, 'returned')
    assert.ok(confirmReturn.json.borrowRequest.actualReturnedAt)
    assert.equal(confirmReturn.json.borrowRequest.wasOverdue, false)
    assert.equal(
      confirmReturn.json.borrowRequest.statusHistory.map((e) => e.status).join('>'),
      'pending>approved>approved>active>return_requested>returned',
    )
    assert.equal((await Resource.findById(book._id)).availabilityStatus, 'available')

    // 19 & 20. Same borrower and another borrower can re-borrow the same resource
    const reborrowSame = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(book._id), requestedDurationDays: 14 },
    })
    assert.equal(reborrowSame.status, 201)
    createdBorrowIds.push(reborrowSame.json.borrowRequest._id)

    const reborrowOther = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: { resourceId: String(book._id), requestedDurationDays: 7 },
    })
    assert.equal(reborrowOther.status, 201)
    createdBorrowIds.push(reborrowOther.json.borrowRequest._id)

    await assertResourceAndHoldInvariants(book._id)
  })

  test('Scenario B: Return conditions (Excellent, Good, Damaged, Lost) and availability protection', async () => {
    async function runFullLifecycleWithReturnCondition(
      condition,
      { mutateResourceBeforeReturn = null, checkOpenHold = undefined } = {},
    ) {
      const book = await createPhysicalResourceFixture({
        title: `Scenario B ${condition} ${Date.now()} ${RUN_ID}`,
      })
      const createRes = await apiJson('/api/borrow-requests', {
        method: 'POST',
        token: borrowerOneToken,
        body: { resourceId: String(book._id), requestedDurationDays: 7 },
      })
      const reqId = createRes.json.borrowRequest._id
      createdBorrowIds.push(reqId)

      await apiJson(`/api/borrow-requests/${reqId}/approve`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      })
      await apiJson(`/api/borrow-requests/${reqId}/confirm-handover`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      })
      await apiJson(`/api/borrow-requests/${reqId}/confirm-handover`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: {},
      })
      await apiJson(`/api/borrow-requests/${reqId}/return-request`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: {},
      })

      if (typeof mutateResourceBeforeReturn === 'function') {
        await mutateResourceBeforeReturn(book)
      }

      if (checkOpenHold) {
        const svcRes = await confirmBorrowReturn({
          user: ownerUser,
          borrowRequestId: reqId,
          body: { condition, punctuality: 'On-time' },
          checkOpenHold,
        })
        return { book, reqId, status: 200, borrowRequest: svcRes }
      }

      const retRes = await apiJson(`/api/borrow-requests/${reqId}/confirm-return`, {
        method: 'PATCH',
        token: ownerToken,
        body: { condition, punctuality: 'On-time' },
      })
      assert.equal(retRes.status, 200)
      return { book, reqId, status: retRes.status, borrowRequest: retRes.json.borrowRequest }
    }

    // Excellent -> available & re-borrowable
    const ex = await runFullLifecycleWithReturnCondition('Excellent')
    assert.equal((await Resource.findById(ex.book._id)).availabilityStatus, 'available')
    const afterExBorrow = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: { resourceId: String(ex.book._id), requestedDurationDays: 7 },
    })
    assert.equal(afterExBorrow.status, 201)
    createdBorrowIds.push(afterExBorrow.json.borrowRequest._id)

    // Good with unavailable already set -> preserved as unavailable
    const goodUnavail = await runFullLifecycleWithReturnCondition('Good', {
      mutateResourceBeforeReturn: async (book) => {
        await Resource.updateOne(
          { _id: book._id },
          { $set: { availabilityStatus: 'unavailable' } },
        )
      },
    })
    assert.equal(
      (await Resource.findById(goodUnavail.book._id)).availabilityStatus,
      'unavailable',
    )

    // Good with open hold -> remains borrowed
    const goodHold = await runFullLifecycleWithReturnCondition('Good', {
      checkOpenHold: async () => true,
    })
    assert.equal(
      (await Resource.findById(goodHold.book._id)).availabilityStatus,
      'borrowed',
    )

    // Damaged -> unavailable & new borrow rejected (409)
    const damaged = await runFullLifecycleWithReturnCondition('Damaged')
    assert.equal(
      (await Resource.findById(damaged.book._id)).availabilityStatus,
      'unavailable',
    )
    const borrowDamaged = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: { resourceId: String(damaged.book._id), requestedDurationDays: 7 },
    })
    assert.equal(borrowDamaged.status, 409)
    assert.equal(borrowDamaged.json.code, 'RESOURCE_NOT_AVAILABLE')

    // Lost -> unavailable & new borrow rejected (409)
    const lost = await runFullLifecycleWithReturnCondition('Lost')
    assert.equal((await Resource.findById(lost.book._id)).availabilityStatus, 'unavailable')
    const borrowLost = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: { resourceId: String(lost.book._id), requestedDurationDays: 7 },
    })
    assert.equal(borrowLost.status, 409)
    assert.equal(borrowLost.json.code, 'RESOURCE_NOT_AVAILABLE')
  })

  test('Scenarios C, D, E & F: Cancellation guards, Competing requests, Restricted users, and Visibility/Moderation rules', async () => {
    // Scenario C: Pending cancel vs Approved cancel vs Unpublished/Removed vs Active/ReturnRequested
    const cBook = await createPhysicalResourceFixture({
      title: `Scenario C Book ${RUN_ID}`,
    })
    const cPending = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(cBook._id), requestedDurationDays: 7 },
    })
    createdBorrowIds.push(cPending.json.borrowRequest._id)
    const cPendingCancel = await apiJson(
      `/api/borrow-requests/${cPending.json.borrowRequest._id}/cancel`,
      {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { reason: 'Changed mind while pending.' },
      },
    )
    assert.equal(cPendingCancel.status, 200)
    assert.equal((await Resource.findById(cBook._id)).availabilityStatus, 'available')
    assert.equal(
      cPendingCancel.json.borrowRequest.cancellation.reason,
      'Changed mind while pending.',
    )

    // Approved cancel when unpublished (pending_review) -> stays unavailable
    const cHiddenBook = await createPhysicalResourceFixture({
      title: `Scenario C Hidden Book ${RUN_ID}`,
    })
    const cHiddenReq = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(cHiddenBook._id), requestedDurationDays: 7 },
    })
    const cHiddenId = cHiddenReq.json.borrowRequest._id
    createdBorrowIds.push(cHiddenId)
    await apiJson(`/api/borrow-requests/${cHiddenId}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    await Resource.updateOne(
      { _id: cHiddenBook._id },
      { $set: { moderationStatus: 'pending_review' } },
    )
    const cHiddenCancel = await apiJson(`/api/borrow-requests/${cHiddenId}/cancel`, {
      method: 'PATCH',
      token: ownerToken,
      body: { reason: 'Moderation pause.' },
    })
    assert.equal(cHiddenCancel.status, 200)
    assert.equal(
      (await Resource.findById(cHiddenBook._id)).availabilityStatus,
      'unavailable',
    )

    // Active & Return-requested cannot be cancelled -> 409
    const cActiveBook = await createPhysicalResourceFixture({
      title: `Scenario C Active Guard ${RUN_ID}`,
    })
    const cActiveReq = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(cActiveBook._id), requestedDurationDays: 7 },
    })
    const cActiveId = cActiveReq.json.borrowRequest._id
    createdBorrowIds.push(cActiveId)
    await apiJson(`/api/borrow-requests/${cActiveId}/approve`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    await apiJson(`/api/borrow-requests/${cActiveId}/confirm-handover`, {
      method: 'PATCH',
      token: ownerToken,
      body: {},
    })
    await apiJson(`/api/borrow-requests/${cActiveId}/confirm-handover`, {
      method: 'PATCH',
      token: borrowerOneToken,
      body: {},
    })
    assert.equal(
      (
        await apiJson(`/api/borrow-requests/${cActiveId}/cancel`, {
          method: 'PATCH',
          token: borrowerOneToken,
          body: {},
        })
      ).status,
      409,
    )
    await apiJson(`/api/borrow-requests/${cActiveId}/return-request`, {
      method: 'PATCH',
      token: borrowerOneToken,
      body: {},
    })
    assert.equal(
      (
        await apiJson(`/api/borrow-requests/${cActiveId}/cancel`, {
          method: 'PATCH',
          token: ownerToken,
          body: {},
        })
      ).status,
      409,
    )

    // Scenario D: Competing requests
    const dBook = await createPhysicalResourceFixture({
      title: `Scenario D Competing ${RUN_ID}`,
    })
    const d1 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(dBook._id), requestedDurationDays: 7 },
    })
    const d2 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: { resourceId: String(dBook._id), requestedDurationDays: 7 },
    })
    const d3 = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: mathToken,
      body: { resourceId: String(dBook._id), requestedDurationDays: 7 },
    })
    createdBorrowIds.push(
      d1.json.borrowRequest._id,
      d2.json.borrowRequest._id,
      d3.json.borrowRequest._id,
    )
    const dApprove = await apiJson(
      `/api/borrow-requests/${d1.json.borrowRequest._id}/approve`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(dApprove.status, 200)

    const { activeHolds, allRequests } = await assertResourceAndHoldInvariants(
      dBook._id,
    )
    assert.equal(activeHolds.length, 1)
    const dRejected = allRequests.filter((r) => r.status === 'rejected')
    assert.equal(dRejected.length, 2)
    for (const r of dRejected) {
      assert.equal(r.decisionReason, COMPETING_REJECTION_REASON)
      const reApprove = await apiJson(`/api/borrow-requests/${r._id}/approve`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      })
      assert.equal(reApprove.status, 409)
    }

    // Scenario E: Restricted borrowers & restricted owners
    assert.equal(
      (
        await apiJson('/api/borrow-requests', {
          method: 'POST',
          token: restrictedToken,
          body: { resourceId: String(cBook._id), requestedDurationDays: 7 },
        })
      ).status,
      403,
    )
    const eBook = await createPhysicalResourceFixture({
      title: `Scenario E Restricted Obligations ${RUN_ID}`,
    })
    const ePendingForOwner = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(eBook._id), requestedDurationDays: 7 },
    })
    createdBorrowIds.push(ePendingForOwner.json.borrowRequest._id)

    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Restricted' } })
    const restrictedOwnerApprove = await apiJson(
      `/api/borrow-requests/${ePendingForOwner.json.borrowRequest._id}/approve`,
      { method: 'PATCH', token: ownerToken, body: {} },
    )
    assert.equal(restrictedOwnerApprove.status, 403)

    // Pre-existing approved obligation completed end-to-end by Restricted borrower & Restricted owner
    const ePreApproved = await BorrowRequest.create({
      resourceId: eBook._id,
      borrowerId: restrictedStudent._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
    })
    createdBorrowIds.push(ePreApproved._id)
    await Resource.updateOne(
      { _id: eBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )

    assert.equal(
      (
        await apiJson(`/api/borrow-requests/${ePreApproved._id}/confirm-handover`, {
          method: 'PATCH',
          token: restrictedToken,
          body: {},
        })
      ).status,
      200,
    )
    assert.equal(
      (
        await apiJson(`/api/borrow-requests/${ePreApproved._id}/confirm-handover`, {
          method: 'PATCH',
          token: ownerToken,
          body: {},
        })
      ).status,
      200,
    )
    assert.equal(
      (
        await apiJson(`/api/borrow-requests/${ePreApproved._id}/return-request`, {
          method: 'PATCH',
          token: restrictedToken,
          body: {},
        })
      ).status,
      200,
    )
    const restrictedReturnConfirm = await apiJson(
      `/api/borrow-requests/${ePreApproved._id}/confirm-return`,
      {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      },
    )
    await User.updateOne({ _id: ownerUser._id }, { $set: { standing: 'Active' } })
    assert.equal(restrictedReturnConfirm.status, 200)
    assert.equal(restrictedReturnConfirm.json.borrowRequest.status, 'returned')
    assert.equal((await Resource.findById(eBook._id)).availabilityStatus, 'available')

    // Scenario F: Visibility & hidden-resource restoration rules
    const unpub = await createPhysicalResourceFixture({
      moderationStatus: 'pending_review',
    })
    const removed = await createPhysicalResourceFixture({
      moderationStatus: 'removed',
    })
    const unavailable = await createPhysicalResourceFixture({
      availableImmediately: false,
      availabilityStatus: 'unavailable',
    })
    const deptOnly = await createPhysicalResourceFixture({
      visibility: 'department',
      department: 'Computer Science',
    })

    assert.equal(
      (
        await apiJson('/api/borrow-requests', {
          method: 'POST',
          token: borrowerOneToken,
          body: { resourceId: String(unpub._id), requestedDurationDays: 7 },
        })
      ).status,
      404,
    )
    assert.equal(
      (
        await apiJson('/api/borrow-requests', {
          method: 'POST',
          token: borrowerOneToken,
          body: { resourceId: String(removed._id), requestedDurationDays: 7 },
        })
      ).status,
      404,
    )
    assert.equal(
      (
        await apiJson('/api/borrow-requests', {
          method: 'POST',
          token: borrowerOneToken,
          body: { resourceId: String(unavailable._id), requestedDurationDays: 7 },
        })
      ).status,
      409,
    )
    assert.equal(
      (
        await apiJson('/api/borrow-requests', {
          method: 'POST',
          token: mathToken,
          body: { resourceId: String(deptOnly._id), requestedDurationDays: 7 },
        })
      ).status,
      403,
    )

    // Hidden resource returned with condition 'Excellent' -> remains unavailable (not restored)
    const fBook = await createPhysicalResourceFixture({
      title: `Scenario F Hidden Return ${RUN_ID}`,
    })
    const fReq = await BorrowRequest.create({
      resourceId: fBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'return_requested',
      borrowedAt: new Date(),
      dueDate: new Date(Date.now() + 7 * MS_PER_DAY),
      returnInfo: { initiatedAt: new Date(), initiatedBy: borrowerOne._id },
    })
    createdBorrowIds.push(fReq._id)
    await Resource.updateOne(
      { _id: fBook._id },
      { $set: { availabilityStatus: 'borrowed', moderationStatus: 'removed' } },
    )
    const fConfirm = await apiJson(`/api/borrow-requests/${fReq._id}/confirm-return`, {
      method: 'PATCH',
      token: ownerToken,
      body: { condition: 'Excellent', punctuality: 'On-time' },
    })
    assert.equal(fConfirm.status, 200)
    assert.equal((await Resource.findById(fBook._id)).availabilityStatus, 'unavailable')
  })

  test('Concurrency Suite & Transaction Rollback Verification (All 8 Race Scenarios + Invariants)', async () => {
    // 1. Two competing approvals for the same resource
    const r1Book = await createPhysicalResourceFixture({
      title: `Race 1 Competing Approve ${RUN_ID}`,
    })
    const r1a = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerOneToken,
      body: { resourceId: String(r1Book._id), requestedDurationDays: 7 },
    })
    const r1b = await apiJson('/api/borrow-requests', {
      method: 'POST',
      token: borrowerTwoToken,
      body: { resourceId: String(r1Book._id), requestedDurationDays: 7 },
    })
    const r1IdA = r1a.json.borrowRequest._id
    const r1IdB = r1b.json.borrowRequest._id
    createdBorrowIds.push(r1IdA, r1IdB)

    const [appA, appB] = await Promise.all([
      apiJson(`/api/borrow-requests/${r1IdA}/approve`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      }),
      apiJson(`/api/borrow-requests/${r1IdB}/approve`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      }),
    ])
    assert.deepEqual([appA.status, appB.status].sort((a, b) => a - b), [200, 409])
    const { activeHolds: r1Holds, allRequests: r1Docs } =
      await assertResourceAndHoldInvariants(r1Book._id)
    assert.equal(r1Holds.length, 1)
    assert.equal(r1Docs.filter((d) => d.status === 'rejected').length, 1)

    // 2. Duplicate handover confirmation by same participant
    const winId = appA.status === 200 ? r1IdA : r1IdB
    const winBorrowerToken = appA.status === 200 ? borrowerOneToken : borrowerTwoToken
    const [dupHandA, dupHandB] = await Promise.all([
      apiJson(`/api/borrow-requests/${winId}/confirm-handover`, {
        method: 'PATCH',
        token: ownerToken,
        body: { pickupLocationNote: 'Spot 1' },
      }),
      apiJson(`/api/borrow-requests/${winId}/confirm-handover`, {
        method: 'PATCH',
        token: ownerToken,
        body: { pickupLocationNote: 'Spot 2' },
      }),
    ])
    assert.deepEqual(
      [dupHandA.status, dupHandB.status].sort((a, b) => a - b),
      [200, 409],
    )

    // 3. Simultaneous borrower + owner handover confirmations on fresh approved booking
    const r3Book = await createPhysicalResourceFixture({
      title: `Race 3 Simultaneous Handover ${RUN_ID}`,
    })
    const r3Approved = await BorrowRequest.create({
      resourceId: r3Book._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'approved',
    })
    createdBorrowIds.push(r3Approved._id)
    await Resource.updateOne(
      { _id: r3Book._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )
    const [simO, simB] = await Promise.all([
      apiJson(`/api/borrow-requests/${r3Approved._id}/confirm-handover`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      }),
      apiJson(`/api/borrow-requests/${r3Approved._id}/confirm-handover`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: {},
      }),
    ])
    assert.equal(simO.status, 200)
    assert.equal(simB.status, 200)
    const r3Doc = await BorrowRequest.findById(r3Approved._id)
    assert.equal(r3Doc.status, 'active')
    assert.equal(
      r3Doc.statusHistory.filter((e) => e.status === 'active').length,
      1,
    )
    await assertResourceAndHoldInvariants(r3Book._id)

    // 4. Cancellation racing with handover activation
    const [race4Cancel, race4Activate] = await Promise.all([
      apiJson(`/api/borrow-requests/${winId}/cancel`, {
        method: 'PATCH',
        token: ownerToken,
        body: {},
      }),
      apiJson(`/api/borrow-requests/${winId}/confirm-handover`, {
        method: 'PATCH',
        token: winBorrowerToken,
        body: {},
      }),
    ])
    assert.deepEqual(
      [race4Cancel.status, race4Activate.status].sort((a, b) => a - b),
      [200, 409],
    )
    await assertResourceAndHoldInvariants(r1Book._id)

    // 5. Duplicate return initiation (on active r3Approved)
    const [retInitA, retInitB] = await Promise.all([
      apiJson(`/api/borrow-requests/${r3Approved._id}/return-request`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { note: 'First return tap' },
      }),
      apiJson(`/api/borrow-requests/${r3Approved._id}/return-request`, {
        method: 'PATCH',
        token: borrowerOneToken,
        body: { note: 'Second return tap' },
      }),
    ])
    assert.deepEqual(
      [retInitA.status, retInitB.status].sort((a, b) => a - b),
      [200, 409],
    )
    const r3AfterInit = await BorrowRequest.findById(r3Approved._id)
    assert.equal(r3AfterInit.status, 'return_requested')
    assert.equal(
      r3AfterInit.statusHistory.filter((e) => e.status === 'return_requested')
        .length,
      1,
    )

    // 6. Concurrent owner return confirmations
    const [retConfA, retConfB] = await Promise.all([
      apiJson(`/api/borrow-requests/${r3Approved._id}/confirm-return`, {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      }),
      apiJson(`/api/borrow-requests/${r3Approved._id}/confirm-return`, {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Excellent', punctuality: 'On-time' },
      }),
    ])
    assert.deepEqual(
      [retConfA.status, retConfB.status].sort((a, b) => a - b),
      [200, 409],
    )
    const r3Final = await BorrowRequest.findById(r3Approved._id)
    assert.equal(r3Final.status, 'returned')
    assert.equal(
      r3Final.statusHistory.filter((e) => e.status === 'returned').length,
      1,
    )
    assert.equal((await Resource.findById(r3Book._id)).availabilityStatus, 'available')
    await assertResourceAndHoldInvariants(r3Book._id)

    // 7. Duplicate concurrent borrow request creation for same borrower/resource
    const [dupCreateA, dupCreateB] = await Promise.all([
      apiJson('/api/borrow-requests', {
        method: 'POST',
        token: borrowerOneToken,
        body: { resourceId: String(r3Book._id), requestedDurationDays: 7 },
      }),
      apiJson('/api/borrow-requests', {
        method: 'POST',
        token: borrowerOneToken,
        body: { resourceId: String(r3Book._id), requestedDurationDays: 7 },
      }),
    ])
    assert.deepEqual(
      [dupCreateA.status, dupCreateB.status].sort((a, b) => a - b),
      [201, 409],
    )
    const dupId =
      dupCreateA.status === 201
        ? dupCreateA.json.borrowRequest._id
        : dupCreateB.json.borrowRequest._id
    createdBorrowIds.push(dupId)
    await assertResourceAndHoldInvariants(r3Book._id)

    // 8. Return confirmation racing with cancel attempt
    const r8Book = await createPhysicalResourceFixture({
      title: `Race 8 ConfirmReturn vs Cancel ${RUN_ID}`,
    })
    const r8Req = await BorrowRequest.create({
      resourceId: r8Book._id,
      borrowerId: borrowerTwo._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      approvedDurationDays: 7,
      status: 'return_requested',
      borrowedAt: new Date(),
      dueDate: new Date(Date.now() + 7 * MS_PER_DAY),
      returnInfo: { initiatedAt: new Date(), initiatedBy: borrowerTwo._id },
    })
    createdBorrowIds.push(r8Req._id)
    await Resource.updateOne(
      { _id: r8Book._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )
    const [race8Confirm, race8Cancel] = await Promise.all([
      apiJson(`/api/borrow-requests/${r8Req._id}/confirm-return`, {
        method: 'PATCH',
        token: ownerToken,
        body: { condition: 'Good', punctuality: 'On-time' },
      }),
      apiJson(`/api/borrow-requests/${r8Req._id}/cancel`, {
        method: 'PATCH',
        token: borrowerTwoToken,
        body: {},
      }),
    ])
    assert.equal(race8Confirm.status, 200)
    assert.equal(race8Cancel.status, 409)
    assert.equal((await BorrowRequest.findById(r8Req._id)).status, 'returned')
    assert.equal((await Resource.findById(r8Book._id)).availabilityStatus, 'available')
    await assertResourceAndHoldInvariants(r8Book._id)

    // Critical transaction rollback checks (approve, cancel, handover, confirm-return)
    const rbBook = await createPhysicalResourceFixture({
      title: `Rollback Verification ${RUN_ID}`,
    })
    const rbPending = await BorrowRequest.create({
      resourceId: rbBook._id,
      borrowerId: borrowerOne._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 7,
      status: 'pending',
    })
    createdBorrowIds.push(rbPending._id)
    await assert.rejects(
      () =>
        approveBorrowRequest({
          user: ownerUser,
          borrowRequestId: String(rbPending._id),
          body: {},
          afterReserveHook: async () => {
            throw new Error('Rollback approve')
          },
        }),
      /Rollback approve/,
    )
    assert.equal((await BorrowRequest.findById(rbPending._id)).status, 'pending')
    assert.equal((await Resource.findById(rbBook._id)).availabilityStatus, 'available')

    await BorrowRequest.updateOne(
      { _id: rbPending._id },
      { $set: { status: 'approved', approvedDurationDays: 7 } },
    )
    await Resource.updateOne(
      { _id: rbBook._id },
      { $set: { availabilityStatus: 'borrowed' } },
    )
    await assert.rejects(
      () =>
        cancelBorrowRequest({
          user: ownerUser,
          borrowRequestId: String(rbPending._id),
          body: {},
          afterCancelHook: async () => {
            throw new Error('Rollback cancel')
          },
        }),
      /Rollback cancel/,
    )
    assert.equal((await BorrowRequest.findById(rbPending._id)).status, 'approved')
    assert.equal((await Resource.findById(rbBook._id)).availabilityStatus, 'borrowed')

    await assert.rejects(
      () =>
        confirmBorrowHandover({
          user: ownerUser,
          borrowRequestId: String(rbPending._id),
          body: {},
          afterHandoverHook: async () => {
            throw new Error('Rollback handover')
          },
        }),
      /Rollback handover/,
    )
    assert.equal(
      (await BorrowRequest.findById(rbPending._id)).handover.ownerConfirmedAt,
      null,
    )

    await BorrowRequest.updateOne(
      { _id: rbPending._id },
      {
        $set: {
          status: 'return_requested',
          borrowedAt: new Date(),
          dueDate: new Date(Date.now() + 7 * MS_PER_DAY),
          returnInfo: { initiatedAt: new Date(), initiatedBy: borrowerOne._id },
        },
      },
    )
    await assert.rejects(
      () =>
        confirmBorrowReturn({
          user: ownerUser,
          borrowRequestId: String(rbPending._id),
          body: { condition: 'Good', punctuality: 'On-time' },
          afterReturnHook: async () => {
            throw new Error('Rollback return')
          },
        }),
      /Rollback return/,
    )
    assert.equal(
      (await BorrowRequest.findById(rbPending._id)).status,
      'return_requested',
    )
    assert.equal((await Resource.findById(rbBook._id)).availabilityStatus, 'borrowed')
  })
})
