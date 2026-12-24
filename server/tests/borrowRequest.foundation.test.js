import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { connectDB } from '../src/config/db.js'
import BorrowRequest from '../src/models/BorrowRequest.js'
import Resource from '../src/models/Resource.js'
import User from '../src/models/User.js'
import { ensureBorrowIndexes } from '../src/scripts/ensureBorrowIndexes.js'
import { hashPassword } from '../src/utils/passwordUtils.js'
import {
  FORBIDDEN_CLIENT_FIELDS,
  validateApprovePayload,
  validateBorrowRequestId,
  validateCancelPayload,
  validateConfirmReturnPayload,
  validateCreateBorrowRequestBody,
  validateHandoverConfirmPayload,
  validateIncomingRequestsQuery,
  validateMyBorrowsQuery,
  validateRejectPayload,
  validateReturnRequestPayload,
} from '../src/validators/borrowRequestValidator.js'
import {
  assertBorrowParticipant,
  assertOwnerEligibility,
  assertResourceBorrowable,
  assertStudentBorrowerEligibility,
  calculateOverdue,
  deriveBorrowStatus,
  formatBorrowRequest,
  hasOpenBorrowHold,
  mapBorrowPersistenceError,
  runBorrowTransaction,
  validateBorrowDurationDecision,
} from '../src/services/borrowRequestService.js'
import { HttpValidationError } from '../src/validators/resourceValidator.js'

const RUN_ID = `fnd${Date.now().toString().slice(-6)}`
const OWNER_EMAIL = `fndowner${RUN_ID}.cs23@bitsathy.ac.in`
const BORROWER_EMAIL = `fndborrower${RUN_ID}.cs23@bitsathy.ac.in`
const OTHER_EMAIL = `fndother${RUN_ID}.ma23@bitsathy.ac.in`

let ownerUser
let borrowerUser
let otherDeptUser
const createdResourceIds = []
const createdBorrowIds = []

async function createPhysicalResourceForTest(overrides = {}) {
  const resource = await Resource.create({
    ownerId: ownerUser._id,
    title: `Foundation Borrow Book ${RUN_ID}`,
    description:
      'Clean textbook used to test A6.3.2 transactions and eligibility helpers.',
    format: 'physical',
    resourceType: 'Physical Textbook',
    department: 'Computer Science',
    subject: 'Algorithms',
    courseCode: 'CS 301',
    academicYear: '3rd Year',
    authorName: 'Foundation Tester',
    editionOrTerm: '4th Ed.',
    visibility: 'campus',
    integrityAccepted: true,
    condition: 'Excellent / Near-Mint',
    lendingDurationDays: 14,
    availableImmediately: true,
    ...overrides,
  })
  createdResourceIds.push(resource._id)
  return resource
}

before(async () => {
  assert.equal(
    process.env.NODE_ENV,
    'test',
    'Foundation tests must run with NODE_ENV=test',
  )
  await connectDB()
  assert.equal(
    mongoose.connection.name,
    'AccessHub_Test',
    'Foundation tests must connect only to AccessHub_Test',
  )

  const pwHash = await hashPassword('Foundation123!')
  ownerUser = await User.create({
    fullName: 'Foundation Owner',
    email: OWNER_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '4th Year',
    phone: '9999999999',
    pickupLocation: 'CS Block Lobby',
  })
  borrowerUser = await User.create({
    fullName: 'Foundation Borrower',
    email: BORROWER_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })
  otherDeptUser = await User.create({
    fullName: 'Foundation Math Student',
    email: OTHER_EMAIL,
    passwordHash: pwHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Mathematics',
    academicYear: '2nd Year',
  })

  await ensureBorrowIndexes({
    expectedDbName: 'AccessHub_Test',
    manageConnection: false,
  })
})

after(async () => {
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
    const userIds = [
      ownerUser?._id,
      borrowerUser?._id,
      otherDeptUser?._id,
    ].filter(Boolean)
    if (userIds.length > 0) {
      await User.deleteMany({ _id: { $in: userIds } })
    }
  }

  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close()
  }
})

describe('AccessHub A6.3.2 Borrowing Foundation (Validators, Helpers & Transactions)', () => {
  test('Validators: create payload accepts valid data and rejects invalid IDs, durations, dates, lengths, and unexpected fields', () => {
    const validId = new mongoose.Types.ObjectId().toString()
    const valid = validateCreateBorrowRequestBody({
      resourceId: validId,
      requestedDurationDays: 14,
      proposedReturnDate: '2027-01-20T00:00:00.000Z',
      borrowerMessage: '  Meet near library tomorrow?  ',
    })
    assert.equal(valid.resourceId, validId)
    assert.equal(valid.requestedDurationDays, 14)
    assert.ok(valid.proposedReturnDate instanceof Date)
    assert.equal(valid.borrowerMessage, 'Meet near library tomorrow?')

    const minimal = validateCreateBorrowRequestBody({
      resourceId: validId,
      requestedDurationDays: 7,
    })
    assert.equal(minimal.proposedReturnDate, null)
    assert.equal(minimal.borrowerMessage, '')

    assert.throws(
      () => validateBorrowRequestId('bad-id'),
      (err) => err instanceof HttpValidationError && err.statusCode === 400 && err.code === 'INVALID_BORROW_REQUEST_ID',
    )

    assert.throws(
      () =>
        validateCreateBorrowRequestBody({
          resourceId: 'invalid',
          requestedDurationDays: 10,
          proposedReturnDate: 'not-a-date',
          borrowerMessage: 'x'.repeat(1001),
        }),
      (err) => {
        assert.equal(err.statusCode, 400)
        assert.ok(err.errors.resourceId)
        assert.ok(err.errors.requestedDurationDays)
        assert.ok(err.errors.proposedReturnDate)
        assert.ok(err.errors.borrowerMessage)
        return true
      },
    )

    assert.throws(
      () =>
        validateCreateBorrowRequestBody({
          resourceId: validId,
          requestedDurationDays: 14,
          extraUnknownProp: 'abc',
        }),
      (err) => err.statusCode === 400 && err.code === 'UNEXPECTED_CLIENT_FIELD',
    )
  })

  test('Validators: rejects every forbidden server-managed field on creation', () => {
    const validId = new mongoose.Types.ObjectId().toString()
    for (const forbidden of FORBIDDEN_CLIENT_FIELDS) {
      assert.throws(
        () =>
          validateCreateBorrowRequestBody({
            resourceId: validId,
            requestedDurationDays: 14,
            [forbidden]: 'tampered',
          }),
        (err) =>
          err instanceof HttpValidationError &&
          err.statusCode === 400 &&
          err.code === 'FORBIDDEN_CLIENT_FIELD' &&
          Boolean(err.errors[forbidden]),
      )
    }
  })

  test('Validators: list queries, pagination limits, and transition payloads', () => {
    const validResId = new mongoose.Types.ObjectId().toString()
    const myQuery = validateMyBorrowsQuery({
      status: 'overdue',
      q: '  Algorithms  ',
      sort: 'due_asc',
      page: '2',
      limit: '25',
    })
    assert.deepEqual(myQuery, {
      status: 'overdue',
      search: 'Algorithms',
      sort: 'due_asc',
      page: 2,
      limit: 25,
      resourceId: null,
    })

    const incoming = validateIncomingRequestsQuery({
      status: 'pending',
      resourceId: validResId,
    })
    assert.equal(incoming.resourceId, validResId)

    assert.throws(
      () =>
        validateMyBorrowsQuery({
          status: 'unknown_status',
          sort: 'random',
          page: 0,
          limit: 51,
          resourceId: validResId,
        }),
      (err) =>
        err.statusCode === 400 &&
        Boolean(err.errors.status) &&
        Boolean(err.errors.sort) &&
        Boolean(err.errors.page) &&
        Boolean(err.errors.limit) &&
        Boolean(err.errors.resourceId),
    )

    assert.deepEqual(validateApprovePayload({ approvedDurationDays: 7, decisionReason: '  OK ' }), {
      approvedDurationDays: 7,
      decisionReason: 'OK',
    })
    assert.throws(
      () => validateApprovePayload({ approvedDurationDays: 10, decisionReason: 'a'.repeat(501) }),
      (err) => err.statusCode === 400 && Boolean(err.errors.approvedDurationDays) && Boolean(err.errors.decisionReason),
    )

    assert.deepEqual(validateRejectPayload({ decisionReason: '  Busy  ' }), { decisionReason: 'Busy' })
    assert.throws(() => validateRejectPayload({ decisionReason: 'r'.repeat(501) }), (err) => err.statusCode === 400)

    assert.deepEqual(validateCancelPayload({ reason: ' Found copy ' }), { reason: 'Found copy' })
    assert.throws(() => validateCancelPayload({ reason: 'r'.repeat(501) }), (err) => err.statusCode === 400)

    assert.deepEqual(validateHandoverConfirmPayload({ pickupLocationNote: '  Gate 2 ' }), { pickupLocationNote: 'Gate 2' })
    assert.throws(() => validateHandoverConfirmPayload({ pickupLocationNote: 'p'.repeat(201) }), (err) => err.statusCode === 400)

    assert.deepEqual(validateReturnRequestPayload({ note: ' Left at desk ' }), { note: 'Left at desk' })
    assert.throws(() => validateReturnRequestPayload({ note: 'n'.repeat(501) }), (err) => err.statusCode === 400)

    const validReturn = validateConfirmReturnPayload({
      condition: 'Good',
      punctuality: 'On-time',
      ownerNote: '  Clean pages  ',
    })
    assert.deepEqual(validReturn, {
      condition: 'Good',
      punctuality: 'On-time',
      ownerNote: 'Clean pages',
    })

    assert.throws(
      () =>
        validateConfirmReturnPayload({
          condition: 'Broken',
          punctuality: 'Super Late',
          ownerNote: 'o'.repeat(501),
        }),
      (err) =>
        err.statusCode === 400 &&
        Boolean(err.errors.condition) &&
        Boolean(err.errors.punctuality) &&
        Boolean(err.errors.ownerNote),
    )
  })

  test('Eligibility helpers enforce student, standing, resource format, availability, visibility, self-borrow, and participant rules', async () => {
    const physicalAvailable = await createPhysicalResourceForTest()
    assertStudentBorrowerEligibility(borrowerUser, { action: 'create' })
    assertResourceBorrowable(physicalAvailable, borrowerUser)

    // Restricted borrower blocked from new requests, permitted for existing obligations
    const restrictedBorrower = { ...borrowerUser.toObject(), standing: 'Restricted' }
    assert.throws(
      () => assertStudentBorrowerEligibility(restrictedBorrower, { action: 'create' }),
      (err) => err.statusCode === 403 && err.code === 'ACCOUNT_RESTRICTED',
    )
    assertStudentBorrowerEligibility(restrictedBorrower, { action: 'complete_existing' })

    // Restricted owner blocked from approving new requests, permitted to reject/confirm return
    const restrictedOwner = { ...ownerUser.toObject(), standing: 'Restricted' }
    assert.throws(
      () => assertOwnerEligibility(restrictedOwner, { action: 'approve' }),
      (err) => err.statusCode === 403 && err.code === 'ACCOUNT_RESTRICTED',
    )
    assertOwnerEligibility(restrictedOwner, { action: 'reject' })
    assertOwnerEligibility(restrictedOwner, { action: 'confirm_return' })

    // Manager blocked from borrowing & lending
    const managerUser = {
      _id: new mongoose.Types.ObjectId(),
      role: 'manager',
      isVerified: true,
      standing: 'Active',
    }
    assert.throws(
      () => assertStudentBorrowerEligibility(managerUser, { action: 'create' }),
      (err) => err.statusCode === 403 && err.code === 'FORBIDDEN_ROLE',
    )

    // Digital resource rejected
    assert.throws(
      () =>
        assertResourceBorrowable(
          {
            _id: new mongoose.Types.ObjectId(),
            ownerId: ownerUser._id,
            format: 'digital',
            moderationStatus: 'published',
            availabilityStatus: 'available',
            visibility: 'campus',
          },
          borrowerUser,
        ),
      (err) => err.statusCode === 400 && err.code === 'DIGITAL_NOT_BORROWABLE',
    )

    // Unavailable resource rejected
    assert.throws(
      () =>
        assertResourceBorrowable(
          {
            ...physicalAvailable.toObject(),
            availabilityStatus: 'borrowed',
          },
          borrowerUser,
        ),
      (err) => err.statusCode === 409 && err.code === 'RESOURCE_NOT_AVAILABLE',
    )

    // Unpublished resource rejected
    assert.throws(
      () =>
        assertResourceBorrowable(
          {
            ...physicalAvailable.toObject(),
            moderationStatus: 'pending_review',
          },
          borrowerUser,
        ),
      (err) => err.statusCode === 404 && err.code === 'RESOURCE_NOT_FOUND',
    )

    // Self-borrow rejected
    assert.throws(
      () => assertResourceBorrowable(physicalAvailable, ownerUser),
      (err) => err.statusCode === 400 && err.code === 'SELF_BORROW_FORBIDDEN',
    )

    // Visibility restrictions enforced (department & course)
    const deptRestricted = {
      ...physicalAvailable.toObject(),
      visibility: 'department',
    }
    assertResourceBorrowable(deptRestricted, borrowerUser)
    assert.throws(
      () => assertResourceBorrowable(deptRestricted, otherDeptUser),
      (err) => err.statusCode === 403 && err.code === 'RESOURCE_ACCESS_DENIED',
    )

    const courseRestricted = {
      ...physicalAvailable.toObject(),
      visibility: 'course',
    }
    assert.throws(
      () => assertResourceBorrowable(courseRestricted, borrowerUser),
      (err) => err.statusCode === 403 && err.code === 'RESOURCE_ACCESS_DENIED',
    )

    // Participant checks
    const sampleBorrow = {
      _id: new mongoose.Types.ObjectId(),
      borrowerId: borrowerUser._id,
      ownerId: ownerUser._id,
    }
    assert.equal(assertBorrowParticipant(sampleBorrow, borrowerUser), 'borrower')
    assert.equal(assertBorrowParticipant(sampleBorrow, ownerUser), 'owner')
    assert.throws(
      () => assertBorrowParticipant(sampleBorrow, otherDeptUser),
      (err) => err.statusCode === 403 && err.code === 'BORROW_ACCESS_DENIED',
    )
    assert.throws(
      () => assertBorrowParticipant(sampleBorrow, borrowerUser, { requiredRole: 'owner' }),
      (err) => err.statusCode === 403 && err.code === 'NOT_RESOURCE_OWNER',
    )
    assert.throws(
      () => assertBorrowParticipant(sampleBorrow, ownerUser, { requiredRole: 'borrower' }),
      (err) => err.statusCode === 403 && err.code === 'NOT_BORROW_BORROWER',
    )
  })

  test('Duration safeguard enforces requested <= owner max and approved <= requested <= owner max', () => {
    assert.deepEqual(
      validateBorrowDurationDecision({
        requestedDurationDays: 14,
        approvedDurationDays: null,
        resourceLendingDurationDays: 21,
      }),
      { requestedDurationDays: 14, approvedDurationDays: 14 },
    )

    assert.deepEqual(
      validateBorrowDurationDecision({
        requestedDurationDays: 14,
        approvedDurationDays: 7,
        resourceLendingDurationDays: 21,
      }),
      { requestedDurationDays: 14, approvedDurationDays: 7 },
    )

    assert.throws(
      () =>
        validateBorrowDurationDecision({
          requestedDurationDays: 14,
          approvedDurationDays: 21,
          resourceLendingDurationDays: 21,
        }),
      (err) => err.statusCode === 400 && err.code === 'APPROVED_EXCEEDS_REQUESTED',
    )

    assert.throws(
      () =>
        validateBorrowDurationDecision({
          requestedDurationDays: 14,
          resourceLendingDurationDays: 7,
        }),
      (err) => err.statusCode === 400 && err.code === 'DURATION_EXCEEDS_MAX',
    )

    assert.throws(
      () =>
        validateBorrowDurationDecision({
          requestedDurationDays: 14,
          approvedDurationDays: 10,
          resourceLendingDurationDays: 14,
        }),
      (err) => err.statusCode === 400 && err.code === 'INVALID_APPROVED_DURATION',
    )
  })

  test('Overdue and status derivation handles active, future, exact due boundary, past UTC, pending, and returned states without mutation', () => {
    const due = new Date('2026-12-10T12:00:00.000Z')

    // Future due date
    assert.deepEqual(
      calculateOverdue(
        { status: 'active', dueDate: due },
        new Date('2026-12-09T12:00:00.000Z'),
      ),
      { isOverdue: false, daysOverdue: 0 },
    )

    // Exactly at dueDate -> not overdue
    assert.deepEqual(calculateOverdue({ status: 'active', dueDate: due }, due), {
      isOverdue: false,
      daysOverdue: 0,
    })

    // 1 second past dueDate -> 1 day overdue
    assert.deepEqual(
      calculateOverdue(
        { status: 'active', dueDate: due },
        new Date('2026-12-10T12:00:01.000Z'),
      ),
      { isOverdue: true, daysOverdue: 1 },
    )

    // 25 hours past dueDate -> 2 days overdue
    assert.deepEqual(
      deriveBorrowStatus(
        { status: 'return_requested', dueDate: due },
        new Date('2026-12-11T13:00:00.000Z'),
      ),
      {
        status: 'return_requested',
        displayStatus: 'overdue',
        isOverdue: true,
        daysOverdue: 2,
      },
    )

    // Pending and returned never overdue even with past dueDate
    assert.deepEqual(
      calculateOverdue(
        { status: 'pending', dueDate: due },
        new Date('2026-12-20T00:00:00.000Z'),
      ),
      { isOverdue: false, daysOverdue: 0 },
    )
    assert.deepEqual(
      calculateOverdue(
        { status: 'returned', dueDate: due },
        new Date('2026-12-20T00:00:00.000Z'),
      ),
      { isOverdue: false, daysOverdue: 0 },
    )

    // Partial handover derives handover_pending displayStatus
    const originalDoc = {
      status: 'approved',
      handover: { ownerConfirmedAt: due, borrowerConfirmedAt: null },
      dueDate: null,
    }
    const derived = deriveBorrowStatus(originalDoc, due)
    assert.equal(derived.displayStatus, 'handover_pending')
    assert.equal(originalDoc.status, 'approved')
    assert.equal('displayStatus' in originalDoc, false)
  })

  test('formatBorrowRequest produces safe payload with redactions, viewerRole, derived overdue fields, and zero mutation', async () => {
    const res = await createPhysicalResourceForTest({
      coverImage: {
        storageKey: 'covers/secret-storage-key.jpg',
        originalName: 'cover.jpg',
        mimeType: 'image/jpeg',
        sizeBytes: 42000,
      },
    })

    const borrowDoc = await BorrowRequest.create({
      resourceId: res._id,
      borrowerId: borrowerUser._id,
      ownerId: ownerUser._id,
      requestedDurationDays: 14,
      approvedDurationDays: 14,
      status: 'active',
      borrowedAt: new Date('2026-12-01T00:00:00.000Z'),
      dueDate: new Date('2026-12-15T00:00:00.000Z'),
      borrowerMessage: 'Need for finals',
    })
    createdBorrowIds.push(borrowDoc._id)

    await borrowDoc.populate([
      { path: 'resourceId' },
      { path: 'borrowerId', select: 'fullName department academicYear email phone' },
      { path: 'ownerId', select: 'fullName department academicYear email phone pickupLocation' },
    ])

    const formatted = formatBorrowRequest(borrowDoc, {
      viewer: borrowerUser,
      now: new Date('2026-12-17T01:00:00.000Z'),
    })

    assert.equal(formatted.viewerRole, 'borrower')
    assert.equal(formatted.status, 'active')
    assert.equal(formatted.displayStatus, 'overdue')
    assert.equal(formatted.isOverdue, true)
    assert.equal(formatted.daysOverdue, 3)

    // No sensitive user info or storageKey leaked
    assert.equal('email' in formatted.owner, false)
    assert.equal('phone' in formatted.owner, false)
    assert.equal('pickupLocation' in formatted.owner, false)
    assert.equal('email' in formatted.borrower, false)
    assert.equal('storageKey' in formatted.resource.coverImage, false)
    assert.equal(
      formatted.resource.coverImage.url,
      `/api/resources/${res._id}/cover`,
    )

    // Original Mongoose document untouched
    assert.equal(borrowDoc.get('isOverdue'), undefined)
    assert.equal(borrowDoc.get('displayStatus'), undefined)
  })

  test('runBorrowTransaction commits atomically, rolls back on error, detects E11000, supports hasOpenBorrowHold, and does not fallback silently', async () => {
    const res = await createPhysicalResourceForTest({ title: `TxBook ${RUN_ID}` })

    // Success transaction updates Resource and creates BorrowRequest atomically
    const created = await runBorrowTransaction(async (session) => {
      assert.equal(session.inTransaction(), true)

      // Calling nested runBorrowTransaction reuses the active session without nesting
      const nestedCheck = await runBorrowTransaction(
        async (innerSession) => innerSession === session,
        { session },
      )
      assert.equal(nestedCheck, true)

      await Resource.findOneAndUpdate(
        { _id: res._id, availabilityStatus: 'available' },
        { $set: { availabilityStatus: 'borrowed' } },
        { session },
      )

      const [doc] = await BorrowRequest.create(
        [
          {
            resourceId: res._id,
            borrowerId: borrowerUser._id,
            ownerId: ownerUser._id,
            requestedDurationDays: 14,
            approvedDurationDays: 14,
            status: 'approved',
          },
        ],
        { session },
      )
      return doc
    })
    createdBorrowIds.push(created._id)

    const updatedRes = await Resource.findById(res._id)
    assert.equal(updatedRes.availabilityStatus, 'borrowed')
    assert.equal(await hasOpenBorrowHold(res._id), true)

    // Rollback check: mutate Resource back to 'available' and throw mid-transaction -> Resource must stay 'borrowed'
    await assert.rejects(
      async () =>
        runBorrowTransaction(async (session) => {
          await Resource.findOneAndUpdate(
            { _id: res._id },
            { $set: { availabilityStatus: 'available' } },
            { session },
          )
          throw new HttpValidationError('Simulated failure mid-transaction', {
            statusCode: 409,
            code: 'SIMULATED_TX_ABORT',
          })
        }),
      (err) => err.code === 'SIMULATED_TX_ABORT' && err.statusCode === 409,
    )

    const afterRollbackRes = await Resource.findById(res._id)
    assert.equal(afterRollbackRes.availabilityStatus, 'borrowed')

    // Duplicate hold E11000 inside transaction is translated to 409 RESOURCE_ALREADY_HELD
    await assert.rejects(
      async () =>
        runBorrowTransaction(async (session) => {
          await BorrowRequest.create(
            [
              {
                resourceId: res._id,
                borrowerId: otherDeptUser._id,
                ownerId: ownerUser._id,
                requestedDurationDays: 7,
                status: 'approved',
              },
            ],
            { session },
          )
        }),
      (err) => err instanceof HttpValidationError && err.statusCode === 409 && err.code === 'RESOURCE_ALREADY_HELD',
    )

    // Mark returned and verify hasOpenBorrowHold becomes false
    await BorrowRequest.updateOne(
      { _id: created._id },
      { $set: { status: 'returned', actualReturnedAt: new Date() } },
    )
    assert.equal(await hasOpenBorrowHold(res._id), false)

    // Direct mapBorrowPersistenceError checks
    const dupBorrowerErr = mapBorrowPersistenceError({
      code: 11000,
      message: 'E11000 duplicate key error index: borrow_requests_one_open_per_borrower',
    })
    assert.equal(dupBorrowerErr.statusCode, 409)
    assert.equal(dupBorrowerErr.code, 'DUPLICATE_BORROW_REQUEST')

    // Disconnected / unsupported connection fails clearly with zero silent fallback
    await assert.rejects(
      async () =>
        runBorrowTransaction(async () => 'should-not-run', {
          connection: { readyState: 0 },
        }),
      /not ready/i,
    )

    // Session cleanup and explicit failure on code 20 (non-replica-set)
    let endedCount = 0
    await assert.rejects(
      async () =>
        runBorrowTransaction(async () => 'never-commits', {
          connection: {
            readyState: 1,
            async startSession() {
              return {
                async withTransaction() {
                  const err = new Error(
                    'Transaction numbers are only allowed on a replica set member or mongos',
                  )
                  err.code = 20
                  throw err
                },
                async endSession() {
                  endedCount += 1
                },
              }
            },
          },
        }),
      /transactions are required/i,
    )
    assert.equal(endedCount, 1)
  })
})
