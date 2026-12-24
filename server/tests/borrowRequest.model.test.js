import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import { connectDB } from '../src/config/db.js'
import BorrowRequest, {
  BORROW_DURATIONS,
  BORROW_STATUSES,
  RETURN_CONDITIONS,
  RETURN_PUNCTUALITY_OPTIONS,
} from '../src/models/BorrowRequest.js'
import Resource from '../src/models/Resource.js'
import User from '../src/models/User.js'
import { ensureBorrowIndexes } from '../src/scripts/ensureBorrowIndexes.js'
import { hashPassword } from '../src/utils/passwordUtils.js'

const RUN_ID = `br${Date.now().toString().slice(-6)}`
const OWNER_EMAIL = `browner${RUN_ID}.cs23@bitsathy.ac.in`
const BORROWER1_EMAIL = `brb1${RUN_ID}.cs23@bitsathy.ac.in`
const BORROWER2_EMAIL = `brb2${RUN_ID}.cs23@bitsathy.ac.in`

let ownerUser
let borrowerOne
let borrowerTwo
const createdResourceIds = []
const createdBorrowIds = []

function buildValidRequestPayload(overrides = {}) {
  return {
    resourceId: createdResourceIds[0],
    borrowerId: borrowerOne._id,
    ownerId: ownerUser._id,
    requestedDurationDays: 14,
    proposedReturnDate: new Date('2027-01-15T00:00:00.000Z'),
    borrowerMessage: 'Hi! Could I borrow this textbook for two weeks?',
    ...overrides,
  }
}

async function createIsolatedPhysicalResource(titleSuffix) {
  const resource = await Resource.create({
    ownerId: ownerUser._id,
    title: `Algorithms Reference ${RUN_ID} ${titleSuffix}`,
    description:
      'Clean physical textbook used solely for BorrowRequest model and index tests.',
    format: 'physical',
    resourceType: 'Physical Textbook',
    department: 'Computer Science',
    subject: 'Algorithms',
    courseCode: 'CS 301',
    academicYear: '3rd Year',
    authorName: 'Borrow Model Tester',
    editionOrTerm: '4th Ed.',
    visibility: 'campus',
    integrityAccepted: true,
    condition: 'Excellent / Near-Mint',
    lendingDurationDays: 21,
    availableImmediately: true,
  })
  createdResourceIds.push(resource._id)
  return resource
}

async function expectValidationReject(payload, expectedPaths = []) {
  await assert.rejects(
    async () => BorrowRequest.create(payload),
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
    'BorrowRequest model tests must run with NODE_ENV=test',
  )
  await connectDB()
  assert.equal(
    mongoose.connection.name,
    'AccessHub_Test',
    'BorrowRequest model tests must connect only to AccessHub_Test',
  )

  const passwordHash = await hashPassword('BorrowModel123!')
  ownerUser = await User.create({
    fullName: 'Borrow Test Owner',
    email: OWNER_EMAIL,
    passwordHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '4th Year',
  })
  borrowerOne = await User.create({
    fullName: 'Borrow Test Student One',
    email: BORROWER1_EMAIL,
    passwordHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '3rd Year',
  })
  borrowerTwo = await User.create({
    fullName: 'Borrow Test Student Two',
    email: BORROWER2_EMAIL,
    passwordHash,
    role: 'student',
    isVerified: true,
    standing: 'Active',
    department: 'Computer Science',
    academicYear: '2nd Year',
  })

  await createIsolatedPhysicalResource('Main')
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
    const testUserIds = [
      ownerUser?._id,
      borrowerOne?._id,
      borrowerTwo?._id,
    ].filter(Boolean)
    if (testUserIds.length > 0) {
      await User.deleteMany({ _id: { $in: testUserIds } })
    }
  }

  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close()
  }
})

describe('AccessHub BorrowRequest Mongoose Model & Index Verification', () => {
  test('1, 5, 16, 17, 18, 19: Valid pending creation, defaults, initial history, timestamps, collection, autoIndex', async () => {
    assert.equal(BorrowRequest.collection.collectionName, 'borrow_requests')
    assert.equal(BorrowRequest.schema.options.autoIndex, false)
    assert.equal(BorrowRequest.schema.options.timestamps, true)

    // Ensure derived runtime fields are NOT persisted on schema
    for (const derivedPath of [
      'isOverdue',
      'daysOverdue',
      'displayStatus',
      'roleForCurrentUser',
    ]) {
      assert.equal(BorrowRequest.schema.path(derivedPath), undefined)
    }

    const res = await createIsolatedPhysicalResource('CreateTest')
    const created = await BorrowRequest.create(
      buildValidRequestPayload({
        resourceId: res._id,
        borrowerMessage: '  Meet near library tomorrow?  ',
      }),
    )
    createdBorrowIds.push(created._id)

    assert.equal(created.status, 'pending')
    assert.equal(created.requestedDurationDays, 14)
    assert.equal(created.borrowerMessage, 'Meet near library tomorrow?')
    assert.equal(created.handover.ownerConfirmedAt, null)
    assert.equal(created.handover.borrowerConfirmedAt, null)
    assert.equal(created.handover.pickupLocationNote, '')
    assert.equal(created.wasOverdue, false)
    assert.equal(created.actualReturnedAt, null)
    assert.ok(created.createdAt instanceof Date)
    assert.ok(created.updatedAt instanceof Date)
    assert.equal(created.statusHistory.length, 1)
    assert.equal(created.statusHistory[0].status, 'pending')
    assert.equal(
      String(created.statusHistory[0].changedBy),
      String(borrowerOne._id),
    )
  })

  test('2, 3, 4: Required fields, borrower != owner rule, invalid ObjectIds, and invalid status rejection', async () => {
    await expectValidationReject({}, [
      'resourceId',
      'borrowerId',
      'ownerId',
      'requestedDurationDays',
    ])

    await expectValidationReject(
      buildValidRequestPayload({
        borrowerId: ownerUser._id,
        ownerId: ownerUser._id,
      }),
      ['borrowerId', 'ownerId'],
    )

    await expectValidationReject(
      buildValidRequestPayload({
        resourceId: 'not-an-object-id',
        borrowerId: 'bad-id',
        ownerId: 'bad-owner',
      }),
      ['resourceId', 'borrowerId', 'ownerId'],
    )

    // Must not allow "overdue" as a stored status
    assert.equal(BORROW_STATUSES.includes('overdue'), false)
    await expectValidationReject(
      buildValidRequestPayload({ status: 'overdue' }),
      ['status'],
    )
    await expectValidationReject(
      buildValidRequestPayload({ status: 'disputed' }),
      ['status'],
    )
  })

  test('6, 7: Requested duration accepts 7, 14, 21 and rejects unsupported values', async () => {
    for (const validDays of BORROW_DURATIONS) {
      const doc = new BorrowRequest(
        buildValidRequestPayload({ requestedDurationDays: validDays }),
      )
      await doc.validate()
    }

    for (const badDays of [0, -7, 10, 14.5, 30, '14 days']) {
      await expectValidationReject(
        buildValidRequestPayload({ requestedDurationDays: badDays }),
        ['requestedDurationDays'],
      )
    }
  })

  test('8: Immutable identity and request fields cannot be altered after creation', async () => {
    const resA = await createIsolatedPhysicalResource('ImmutableA')
    const resB = await createIsolatedPhysicalResource('ImmutableB')
    const originalDate = new Date('2027-02-01T00:00:00.000Z')

    const created = await BorrowRequest.create(
      buildValidRequestPayload({
        resourceId: resA._id,
        borrowerId: borrowerOne._id,
        ownerId: ownerUser._id,
        requestedDurationDays: 7,
        proposedReturnDate: originalDate,
      }),
    )
    createdBorrowIds.push(created._id)

    // Mutate via instance .save()
    created.resourceId = resB._id
    created.borrowerId = borrowerTwo._id
    created.ownerId = borrowerTwo._id
    created.requestedDurationDays = 21
    created.proposedReturnDate = new Date('2027-03-01T00:00:00.000Z')
    await created.save()

    // Mutate via updateOne
    await BorrowRequest.updateOne(
      { _id: created._id },
      {
        $set: {
          resourceId: resB._id,
          borrowerId: borrowerTwo._id,
          ownerId: borrowerTwo._id,
          requestedDurationDays: 21,
          proposedReturnDate: new Date('2027-03-01T00:00:00.000Z'),
        },
      },
    )

    const reloaded = await BorrowRequest.findById(created._id)
    assert.equal(String(reloaded.resourceId), String(resA._id))
    assert.equal(String(reloaded.borrowerId), String(borrowerOne._id))
    assert.equal(String(reloaded.ownerId), String(ownerUser._id))
    assert.equal(reloaded.requestedDurationDays, 7)
    assert.equal(
      reloaded.proposedReturnDate.toISOString(),
      originalDate.toISOString(),
    )
  })

  test('9, 10, 11: Borrower message length, decision info, and approvedDurationDays validation', async () => {
    await expectValidationReject(
      buildValidRequestPayload({ borrowerMessage: 'x'.repeat(1001) }),
      ['borrowerMessage'],
    )

    await expectValidationReject(
      buildValidRequestPayload({
        decisionReason: 'y'.repeat(501),
        approvedDurationDays: 10,
        decisionBy: 'invalid-id',
      }),
      ['decisionReason', 'approvedDurationDays', 'decisionBy'],
    )

    const validDecisionDoc = new BorrowRequest(
      buildValidRequestPayload({
        status: 'approved',
        decisionBy: ownerUser._id,
        decisionAt: new Date(),
        decisionReason: '  Approved for library pickup.  ',
        approvedDurationDays: 7,
      }),
    )
    await validDecisionDoc.validate()
    assert.equal(
      validDecisionDoc.decisionReason,
      'Approved for library pickup.',
    )
    assert.equal(validDecisionDoc.approvedDurationDays, 7)
  })

  test('12, 13, 14, 15, 16: Handover, return condition/punctuality, cancellation, and statusHistory validation', async () => {
    const res = await createIsolatedPhysicalResource('Subdocs')
    const now = new Date()

    const partialHandoverDoc = new BorrowRequest(
      buildValidRequestPayload({
        resourceId: res._id,
        status: 'approved',
        handover: {
          ownerConfirmedAt: now,
          pickupLocationNote: '  Main Library Gate 2  ',
        },
      }),
    )
    await partialHandoverDoc.validate()
    assert.ok(partialHandoverDoc.handover.ownerConfirmedAt instanceof Date)
    assert.equal(partialHandoverDoc.handover.borrowerConfirmedAt, null)
    assert.equal(
      partialHandoverDoc.handover.pickupLocationNote,
      'Main Library Gate 2',
    )

    await expectValidationReject(
      buildValidRequestPayload({
        handover: { pickupLocationNote: 'z'.repeat(201) },
      }),
      ['handover.pickupLocationNote'],
    )

    for (const condition of RETURN_CONDITIONS) {
      for (const punctuality of RETURN_PUNCTUALITY_OPTIONS) {
        const retDoc = new BorrowRequest(
          buildValidRequestPayload({
            status: 'returned',
            actualReturnedAt: now,
            wasOverdue: false,
            returnInfo: {
              initiatedAt: now,
              initiatedBy: borrowerOne._id,
              borrowerNote: 'Returned clean',
              confirmedAt: now,
              confirmedBy: ownerUser._id,
              condition,
              punctuality,
              ownerNote: 'Confirmed',
            },
          }),
        )
        await retDoc.validate()
      }
    }

    await expectValidationReject(
      buildValidRequestPayload({
        returnInfo: {
          condition: 'Destroyed',
          punctuality: 'Very late',
          borrowerNote: 'b'.repeat(501),
          ownerNote: 'o'.repeat(501),
        },
        cancellation: {
          cancelledBy: 'not-an-id',
          reason: 'c'.repeat(501),
        },
      }),
      [
        'returnInfo.condition',
        'returnInfo.punctuality',
        'returnInfo.borrowerNote',
        'returnInfo.ownerNote',
        'cancellation.cancelledBy',
        'cancellation.reason',
      ],
    )

    await expectValidationReject(
      buildValidRequestPayload({
        statusHistory: [
          {
            status: 'nonexistent_status',
            changedBy: 'bad-actor',
            note: 'n'.repeat(501),
          },
        ],
      }),
      [
        'statusHistory.0.status',
        'statusHistory.0.changedBy',
        'statusHistory.0.note',
      ],
    )
  })

  test('20: All six approved indexes are declared on schema and verified in AccessHub_Test', async () => {
    const schemaIndexes = BorrowRequest.schema.indexes()
    const declaredByName = new Map(
      schemaIndexes.map(([keys, opts]) => [opts.name, { keys, opts }]),
    )

    const expectedNames = [
      'borrow_requests_one_active_hold',
      'borrow_requests_one_open_per_borrower',
      'borrow_requests_borrower_loans',
      'borrow_requests_owner_incoming',
      'borrow_requests_resource_status',
      'borrow_requests_due_tracking',
    ]

    for (const name of expectedNames) {
      assert.ok(declaredByName.has(name), `Schema missing index "${name}"`)
    }

    // Re-running ensureBorrowIndexes must succeed idempotently
    const verified = await ensureBorrowIndexes({
      expectedDbName: 'AccessHub_Test',
      manageConnection: false,
    })
    assert.deepEqual(verified, expectedNames)

    const liveIndexes = await BorrowRequest.collection.indexes()
    const liveByName = new Map(liveIndexes.map((idx) => [idx.name, idx]))

    for (const name of expectedNames) {
      assert.ok(liveByName.has(name), `Live collection missing index "${name}"`)
    }

    const activeHold = liveByName.get('borrow_requests_one_active_hold')
    assert.deepEqual(activeHold.key, { resourceId: 1 })
    assert.equal(activeHold.unique, true)
    assert.deepEqual(activeHold.partialFilterExpression, {
      status: { $in: ['approved', 'active', 'return_requested'] },
    })

    const openPerBorrower = liveByName.get(
      'borrow_requests_one_open_per_borrower',
    )
    assert.deepEqual(openPerBorrower.key, { resourceId: 1, borrowerId: 1 })
    assert.equal(openPerBorrower.unique, true)
    assert.deepEqual(openPerBorrower.partialFilterExpression, {
      status: { $in: ['pending', 'approved', 'active', 'return_requested'] },
    })
  })

  test('21, 22, 23: Partial unique index behavior for holds, duplicate open requests, and terminal re-borrowing', async () => {
    const res = await createIsolatedPhysicalResource('PartialIndexes')

    // Multiple different borrowers CAN have pending requests for the same resource
    const pendingB1 = await BorrowRequest.create(
      buildValidRequestPayload({
        resourceId: res._id,
        borrowerId: borrowerOne._id,
        status: 'pending',
      }),
    )
    createdBorrowIds.push(pendingB1._id)

    const pendingB2 = await BorrowRequest.create(
      buildValidRequestPayload({
        resourceId: res._id,
        borrowerId: borrowerTwo._id,
        status: 'pending',
      }),
    )
    createdBorrowIds.push(pendingB2._id)

    // Test 22: Same borrower CANNOT open a second request on the same resource while pending
    await assert.rejects(
      async () =>
        BorrowRequest.create(
          buildValidRequestPayload({
            resourceId: res._id,
            borrowerId: borrowerOne._id,
            status: 'pending',
          }),
        ),
      (err) => err?.code === 11000,
    )

    // Approve B1 -> moves to 'approved' (active hold)
    pendingB1.status = 'approved'
    pendingB1.approvedDurationDays = 14
    await pendingB1.save()

    // Test 21: Rejects concurrent active hold ('approved' | 'active' | 'return_requested') for another borrower
    for (const conflictStatus of ['approved', 'active', 'return_requested']) {
      await assert.rejects(
        async () => {
          pendingB2.status = conflictStatus
          await pendingB2.save()
        },
        (err) => err?.code === 11000,
      )
    }

    // Move B1 to terminal 'returned' and B2 to terminal 'rejected'
    await BorrowRequest.updateOne(
      { _id: pendingB1._id },
      { $set: { status: 'returned', actualReturnedAt: new Date() } },
    )
    await BorrowRequest.updateOne(
      { _id: pendingB2._id },
      { $set: { status: 'rejected', decisionAt: new Date() } },
    )

    // Test 23: Terminal statuses allow future borrowing requests for the same resource & borrower
    const reborrowB1 = await BorrowRequest.create(
      buildValidRequestPayload({
        resourceId: res._id,
        borrowerId: borrowerOne._id,
        status: 'pending',
      }),
    )
    createdBorrowIds.push(reborrowB1._id)
    assert.equal(reborrowB1.status, 'pending')

    // After cancelling reborrowB1, borrowerTwo can also request and hold the resource
    await BorrowRequest.updateOne(
      { _id: reborrowB1._id },
      { $set: { status: 'cancelled' } },
    )
    const activeB2 = await BorrowRequest.create(
      buildValidRequestPayload({
        resourceId: res._id,
        borrowerId: borrowerTwo._id,
        status: 'active',
        borrowedAt: new Date(),
        dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      }),
    )
    createdBorrowIds.push(activeB2._id)
    assert.equal(activeB2.status, 'active')
  })
})
