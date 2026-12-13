export const TRANSACTION_STATUSES = [
  { label: 'Requested', tone: 'neutral' },
  { label: 'Accepted', tone: 'primary' },
  { label: 'Handover Pending', tone: 'warning' },
  { label: 'Active', tone: 'success' },
  { label: 'Return Pending', tone: 'warning' },
  { label: 'Returned', tone: 'success' },
  { label: 'Completed', tone: 'success' },
  { label: 'Overdue', tone: 'error' },
  { label: 'Disputed', tone: 'error' },
]

const COVER_ALGORITHMS =
  'https://lh3.googleusercontent.com/aida/ALJJyrCul5qz0W90JqQ69tEqfmN7PoOGY8oRWXJECc2No0oydZJBjNcyIyvz5sF3RQaJV90KhQJCKaL1pPPbYHvD9dLejqljtTXHEXJ07YcgTfzmnBOmXO_js6gWXA0lsa0-7q0m6jm4mrWArpoVi0dVC5cPtHUvtg77cMqwAQ87uqezxHCk8buPYUnlBBuNR3POVXDNsiEwyCgDBIYRMLSK2ZaCPCO5mv5wh-Wb1NzKPKHb69GDzIzTZq1ckcnFw2jH_Q'

export const INITIAL_OUTGOING_LOANS = [
  {
    id: 'LN-4091',
    resourceId: 'linear-algebra-proofs',
    title: 'Linear Algebra & Matrix Theory (5th Ed.)',
    course: 'MATH 240 · Physical Book',
    courseCode: 'MATH 240',
    formatLabel: 'Physical Book',
    durationLabel: '14-day physical loan',
    role: 'Borrower',
    counterparty: {
      name: 'Lucas Chen',
      initials: 'LC',
      rating: 4.8,
      loansLabel: '12 loans',
    },
    borrowDate: '2026-11-18',
    borrowLabel: 'Nov 18',
    handoverLabel: 'Nov 18, 2026',
    dueDate: '2026-12-02',
    dueLabel: 'Dec 02',
    dueFullLabel: 'Dec 2, 2026',
    dueNote: '5 days overdue',
    status: 'Overdue',
    group: 'active',
    handoverConfirmed: { lender: true, borrower: true },
    returnConfirmed: { borrower: false, lender: false },
  },
  {
    id: 'TXN-4082',
    resourceId: 'intro-to-algorithms',
    title: 'Introduction to Algorithms (4th Ed.)',
    course: 'CS 301 · Physical Book',
    courseCode: 'CS 301',
    formatLabel: 'Physical Book',
    durationLabel: '14-day physical loan',
    role: 'Borrower',
    counterparty: {
      name: 'Maya Krishnan',
      initials: 'MK',
      rating: 4.9,
      loansLabel: '18 loans',
    },
    borrowDate: '2026-12-08',
    borrowLabel: 'Dec 08',
    handoverLabel: 'Dec 8, 2026',
    dueDate: '2026-12-22',
    dueLabel: 'Dec 22',
    dueFullLabel: 'Dec 22, 2026',
    dueNote: 'Due in 14 days',
    status: 'Active',
    group: 'active',
    handoverConfirmed: { lender: true, borrower: true },
    returnConfirmed: { borrower: false, lender: false },
  },
  {
    id: 'LN-4102',
    resourceId: 'organic-chemistry-mechanisms',
    title: 'Organic Chemistry Lab Manual',
    course: 'CHEM 212 · Spiral Binder',
    courseCode: 'CHEM 212',
    formatLabel: 'Spiral Binder',
    durationLabel: '14-day physical loan',
    role: 'Borrower',
    counterparty: {
      name: 'Priya Nair',
      initials: 'PN',
      rating: 5.0,
      loansLabel: '31 shares',
    },
    borrowDate: '2026-11-20',
    borrowLabel: 'Nov 20',
    handoverLabel: 'Nov 20, 2026',
    dueDate: '2026-12-08',
    dueLabel: 'Dec 08',
    dueFullLabel: 'Dec 8, 2026',
    dueNote: 'Return confirmation pending',
    status: 'Return Pending',
    group: 'active',
    handoverConfirmed: { lender: true, borrower: true },
    returnConfirmed: { borrower: true, lender: false },
  },
  {
    id: 'LN-4128',
    resourceId: 'macroeconomic-theory',
    title: 'Macroeconomic Theory Notes',
    course: 'ECON 305 · Bound Notebook',
    courseCode: 'ECON 305',
    formatLabel: 'Bound Notebook',
    durationLabel: '14-day physical loan',
    role: 'Borrower',
    counterparty: {
      name: 'Elena Rostova',
      initials: 'ER',
      rating: 4.9,
      loansLabel: '22 loans',
    },
    borrowDate: '2026-12-06',
    borrowLabel: 'Dec 06',
    handoverLabel: 'Dec 8, 2026',
    dueDate: '2026-12-20',
    dueLabel: 'Dec 20',
    dueFullLabel: 'Dec 20, 2026',
    dueNote: 'Ready for pickup',
    status: 'Accepted',
    group: 'active',
    handoverConfirmed: { lender: false, borrower: false },
    returnConfirmed: { borrower: false, lender: false },
  },
  {
    id: 'LN-4133',
    resourceId: 'operating-systems-locks',
    title: 'Operating Systems: Three Easy Pieces',
    course: 'CS 410 · Physical Book',
    courseCode: 'CS 410',
    formatLabel: 'Physical Book',
    durationLabel: '14-day physical loan',
    role: 'Borrower',
    counterparty: {
      name: 'Marcus Vance',
      initials: 'MV',
      rating: 4.7,
      loansLabel: '9 shares',
    },
    borrowDate: '2026-12-06',
    borrowLabel: 'Dec 06',
    handoverLabel: 'Pending',
    dueDate: '2026-12-20',
    dueLabel: 'Dec 20',
    dueFullLabel: 'Dec 20, 2026',
    dueNote: 'Awaiting lender decision',
    status: 'Requested',
    group: 'pending',
    handoverConfirmed: { lender: false, borrower: false },
    returnConfirmed: { borrower: false, lender: false },
  },
  {
    id: 'LN-3988',
    resourceId: 'cell-biology-lab-sketches',
    title: 'Cell Biology Lab Sketches',
    course: 'BIO 118 · Handwritten Notes',
    courseCode: 'BIO 118',
    formatLabel: 'Handwritten Notes',
    durationLabel: '14-day physical loan',
    role: 'Borrower',
    counterparty: {
      name: 'Hannah Kim',
      initials: 'HK',
      rating: 5.0,
      loansLabel: '15 loans',
    },
    borrowDate: '2026-11-02',
    borrowLabel: 'Nov 02',
    handoverLabel: 'Nov 2, 2026',
    dueDate: '2026-11-16',
    dueLabel: 'Nov 16',
    dueFullLabel: 'Nov 16, 2026',
    dueNote: 'Returned Nov 15',
    status: 'Completed',
    group: 'completed',
    handoverConfirmed: { lender: true, borrower: true },
    returnConfirmed: { borrower: true, lender: true },
  },
]

export const INITIAL_INCOMING_REQUESTS = [
  {
    id: 'REQ-501',
    resourceId: 'intro-to-algorithms',
    title: 'Introduction to Algorithms (4th Ed.)',
    course: 'CS 301 · Physical Book',
    courseCode: 'CS 301',
    formatLabel: 'Physical Book',
    durationLabel: '14-day physical loan',
    coverImage: COVER_ALGORITHMS,
    role: 'Lender',
    counterparty: {
      name: 'Priya Nair',
      initials: 'PN',
      rating: 5.0,
      loansLabel: '14 borrows',
    },
    requestedDateLabel: 'Dec 7',
    proposedWindowLabel: 'Dec 9 – Dec 23',
    handoverLabel: 'Dec 9, 2026',
    dueFullLabel: 'Dec 23, 2026',
    message: 'Hi! Could I borrow CLRS for my CS 301 final prep?',
    status: 'Requested',
    handoverConfirmed: { lender: false, borrower: false },
    returnConfirmed: { borrower: false, lender: false },
  },
  {
    id: 'REQ-502',
    resourceId: 'linear-algebra-proofs',
    title: 'CS 301 Midterm Review Notebook',
    course: 'CS 301 · Handwritten Notes',
    courseCode: 'CS 301',
    formatLabel: 'Handwritten Notes',
    durationLabel: '7-day physical loan',
    coverImage: null,
    role: 'Lender',
    counterparty: {
      name: 'Samir Patel',
      initials: 'SP',
      rating: 4.8,
      loansLabel: '11 borrows',
    },
    requestedDateLabel: 'Dec 7',
    proposedWindowLabel: 'Dec 10 – Dec 17',
    handoverLabel: 'Dec 10, 2026',
    dueFullLabel: 'Dec 17, 2026',
    message: 'Would love to review your dynamic programming diagrams for a week.',
    status: 'Requested',
    handoverConfirmed: { lender: false, borrower: false },
    returnConfirmed: { borrower: false, lender: false },
  },
]

export const INITIAL_SHARED_RESOURCES = [
  {
    id: 'intro-to-algorithms',
    title: 'Introduction to Algorithms (4th Ed.)',
    format: 'physical',
    coverImage: COVER_ALGORITHMS,
    statusLabel: 'Available · 14-day loan',
    metaLine: 'Physical Textbook · CS 301 · 1 pending request · 4 completed loans',
    actionLabel: 'View Listing',
  },
  {
    id: 'operating-systems-locks',
    title: 'CS 410 Concurrency & Locks Study Guide',
    format: 'digital',
    coverImage: null,
    statusLabel: 'Published · Downloadable PDF',
    metaLine: 'Digital PDF · 42 pages · 19 peer views · AI Tutor enabled',
    actionLabel: 'View Listing',
  },
  {
    id: 'linear-algebra-proofs',
    title: 'Linear Algebra Proofs Notebook',
    format: 'physical',
    coverImage: null,
    statusLabel: 'Available · 7-day loan',
    metaLine: 'Handwritten Notes · MATH 240 · 0 pending requests · 3 completed loans',
    actionLabel: 'View Listing',
  },
]

// Session-scoped local store so preview transitions stay consistent across MyLoans <-> BorrowingDetails <-> BorrowRequest
let localOutgoingLoans = [...INITIAL_OUTGOING_LOANS]
let localIncomingRequests = [...INITIAL_INCOMING_REQUESTS]

export function getOutgoingLoans() {
  return localOutgoingLoans
}

export function getIncomingBorrowRequests() {
  return localIncomingRequests
}

export function getSharedResourcesByStudent() {
  return INITIAL_SHARED_RESOURCES
}

export function createLocalBorrowRequest({
  resource,
  durationDays,
  returnDate,
  message,
}) {
  const txId = `TXN-${Math.floor(4150 + Math.random() * 800)}`
  const parsedReturn = new Date(`${returnDate}T00:00:00`)
  const validDate = !Number.isNaN(parsedReturn.getTime())
  const dueLabel = validDate
    ? parsedReturn.toLocaleDateString('en-US', { month: 'short', day: '2-digit' })
    : returnDate
  const dueFullLabel = validDate
    ? parsedReturn.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : returnDate

  const newLoan = {
    id: txId,
    resourceId: resource.id,
    title: resource.title,
    course: `${resource.courseCode} · ${resource.category}`,
    courseCode: resource.courseCode,
    formatLabel: resource.category,
    durationLabel: `${durationDays}-day physical loan`,
    role: 'Borrower',
    counterparty: {
      name: resource.owner.name,
      initials: resource.owner.initials,
      rating: resource.owner.rating,
      loansLabel: resource.owner.activityLabel,
    },
    borrowDate: '2026-12-08',
    borrowLabel: 'Dec 08',
    handoverLabel: 'Dec 8, 2026',
    dueDate: returnDate,
    dueLabel,
    dueFullLabel,
    dueNote: 'Requested',
    message,
    status: 'Requested',
    group: 'pending',
    handoverConfirmed: { lender: false, borrower: false },
    returnConfirmed: { borrower: false, lender: false },
  }

  localOutgoingLoans = [newLoan, ...localOutgoingLoans]
  return newLoan
}

export function updateOutgoingLoanStatus(txId, nextStatus, extra = {}) {
  const groupForStatus =
    nextStatus === 'Requested'
      ? 'pending'
      : nextStatus === 'Completed' || nextStatus === 'Returned'
        ? 'completed'
        : 'active'

  localOutgoingLoans = localOutgoingLoans.map((item) =>
    item.id === txId
      ? { ...item, status: nextStatus, group: groupForStatus, ...extra }
      : item,
  )
  return localOutgoingLoans
}

export function updateIncomingRequestStatus(reqId, nextStatus) {
  localIncomingRequests = localIncomingRequests.map((item) =>
    item.id === reqId ? { ...item, status: nextStatus } : item,
  )
  return localIncomingRequests
}

export function getBorrowingTransactionById(txId) {
  return (
    localOutgoingLoans.find((item) => item.id === txId) ||
    localIncomingRequests.find((item) => item.id === txId) ||
    null
  )
}

export function computeLoanSummary(loans) {
  return {
    active: loans.filter((l) =>
      ['Active', 'Accepted', 'Handover Pending', 'Return Pending'].includes(l.status),
    ).length,
    pending: loans.filter((l) => l.status === 'Requested').length,
    returned: loans.filter((l) => ['Returned', 'Completed'].includes(l.status)).length,
    overdue: loans.filter((l) => l.status === 'Overdue').length,
  }
}

export function getStatusTone(status) {
  switch (status) {
    case 'Overdue':
    case 'Disputed':
    case 'Declined':
      return 'error'
    case 'Active':
    case 'Returned':
    case 'Completed':
    case 'Accepted':
      return 'success'
    case 'Handover Pending':
    case 'Return Pending':
      return 'warning'
    case 'Requested':
    default:
      return 'neutral'
  }
}
