import {
  computeLoanSummary,
  getIncomingBorrowRequests,
  getOutgoingLoans,
  getSharedResourcesByStudent,
} from './borrowingService'

export const PROFILE_DEPARTMENTS = [
  'Computer Science',
  'Mathematics',
  'Biology & Chemistry',
  'Economics',
  'Electrical Engineering',
]

export const PROFILE_ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Graduate',
]

const INITIAL_STUDENT_PROFILE = {
  studentId: 'STU-2026-0842',
  email: 'jordan.cs23@bitsathy.ac.in',
  fullName: 'Jordan Alvarez',
  initials: 'JA',
  department: 'Computer Science',
  academicYear: '3rd Year',
  phone: '+1 (555) 284-9104',
  pickupLocation: 'Science Library Lobby — Ground Floor Desk',
  reputation: {
    overall: '4.9',
    completedLoans: 34,
    badge: 'Trusted Lender',
    conditionScore: '4.95 / 5.0',
    conditionDetail: '100% no-damage record',
    punctualityScore: '4.85 / 5.0',
    punctualityDetail: '33 of 34 on time',
  },
  stats: {
    sharedTotal: 14,
    sharedBreakdown: '9 books · 5 devices',
    borrowedTotal: 22,
    activeLoansNote: '2 currently active',
    returnedTotal: 20,
    punctualityRate: '95% on-time rate',
    avgRating: '4.9',
    reviewCount: 'From 34 peer reviews',
  },
  notifications: {
    borrowAndHandover: true,
    returnReminders: true,
    messagingDigest: false,
  },
}

function cloneProfile(profile) {
  return {
    ...profile,
    reputation: { ...profile.reputation },
    stats: { ...profile.stats },
    notifications: { ...profile.notifications },
  }
}

export function getInitialStudentProfile() {
  return cloneProfile(INITIAL_STUDENT_PROFILE)
}

export function deriveInitials(fullName) {
  const parts = String(fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (parts.length === 0) {
    return 'ST'
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase()
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function validateProfileFields({ fullName, phone }) {
  const errors = {}
  const trimmedName = String(fullName || '').trim()
  const trimmedPhone = String(phone || '').trim()

  if (!trimmedName) {
    errors.fullName = 'Full name is required.'
  }

  const digitsCount = trimmedPhone.replace(/\D/g, '').length
  if (!trimmedPhone || digitsCount < 7) {
    errors.phone = 'Enter a valid campus or mobile phone number.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  }
}

export function saveStudentProfileLocally(currentProfile, updates) {
  const trimmedName = String(updates.fullName || '').trim()
  const nextProfile = {
    ...currentProfile,
    fullName: trimmedName,
    initials: deriveInitials(trimmedName),
    phone: String(updates.phone || '').trim(),
    department: updates.department || currentProfile.department,
    academicYear: updates.academicYear || currentProfile.academicYear,
    pickupLocation: String(updates.pickupLocation || '').trim(),
  }

  return cloneProfile(nextProfile)
}

export function saveNotificationPreferencesLocally(currentProfile, notifications) {
  return {
    ...cloneProfile(currentProfile),
    notifications: {
      ...currentProfile.notifications,
      ...notifications,
    },
  }
}

export function validatePasswordChange({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  if (!currentPassword || !newPassword || !confirmPassword) {
    return {
      isValid: false,
      error: 'Please fill in all three password fields before updating.',
    }
  }

  if (newPassword.length < 8) {
    return {
      isValid: false,
      error: 'New password must be at least 8 characters long.',
    }
  }

  if (newPassword !== confirmPassword) {
    return {
      isValid: false,
      error: 'New password and confirmation do not match.',
    }
  }

  return {
    isValid: true,
    error: '',
  }
}

export function getReputationAnalytics(range = 'semester') {
  const outgoing = getOutgoingLoans()
  const incoming = getIncomingBorrowRequests()
  const shared = getSharedResourcesByStudent()
  const summary = computeLoanSummary(outgoing)

  const rangePresets = {
    '30d': {
      borrowedTotal: String(Math.max(5, outgoing.length - 1)),
      lentTotal: String(Math.max(4, shared.length + 1)),
      activeCompleted: `${summary.active} / ${summary.returned + 7}`,
      overdueCount: String(summary.overdue),
      completionRate: '95.8%',
      trends: [
        { month: 'Sep', borrowed: 1, lent: 1, borrowedPct: 25, lentPct: 20 },
        { month: 'Oct', borrowed: 2, lent: 1, borrowedPct: 40, lentPct: 25 },
        { month: 'Nov', borrowed: 2, lent: 2, borrowedPct: 45, lentPct: 40 },
        { month: 'Dec', borrowed: 3, lent: 2, borrowedPct: 55, lentPct: 45 },
      ],
    },
    semester: {
      borrowedTotal: String(12 + outgoing.length),
      lentTotal: String(11 + shared.length),
      activeCompleted: `${summary.active} / ${27 + summary.returned}`,
      overdueCount: String(summary.overdue),
      completionRate: '96.8%',
      trends: [
        { month: 'Sep', borrowed: 4, lent: 3, borrowedPct: 55, lentPct: 40 },
        { month: 'Oct', borrowed: 6, lent: 4, borrowedPct: 80, lentPct: 55 },
        { month: 'Nov', borrowed: 5, lent: 5, borrowedPct: 68, lentPct: 68 },
        { month: 'Dec', borrowed: 3, lent: 2, borrowedPct: 40, lentPct: 28 },
      ],
    },
    all: {
      borrowedTotal: String(36 + outgoing.length),
      lentTotal: String(28 + shared.length),
      activeCompleted: `${summary.active} / ${65 + summary.returned}`,
      overdueCount: String(summary.overdue),
      completionRate: '97.4%',
      trends: [
        { month: 'Sep', borrowed: 9, lent: 7, borrowedPct: 72, lentPct: 58 },
        { month: 'Oct', borrowed: 12, lent: 9, borrowedPct: 92, lentPct: 76 },
        { month: 'Nov', borrowed: 11, lent: 10, borrowedPct: 84, lentPct: 80 },
        { month: 'Dec', borrowed: 10, lent: 5, borrowedPct: 75, lentPct: 48 },
      ],
    },
  }

  const metrics = rangePresets[range] || rangePresets.semester

  const transactions = [
    ...outgoing.map((loan) => ({
      id: loan.id,
      resource: loan.title,
      counterpartyLabel: `${loan.counterparty.name} (Owner)`,
      txDate: loan.borrowLabel,
      dueOrReturned:
        loan.status === 'Completed'
          ? loan.dueNote
          : `Due ${loan.dueLabel}`,
      status: loan.status,
      condition:
        loan.status === 'Completed'
          ? 'Excellent'
          : loan.status === 'Overdue'
            ? 'Pending Return'
            : 'Pending',
      punctuality:
        loan.status === 'Completed'
          ? 'On-time'
          : loan.status === 'Overdue'
            ? loan.dueNote
            : 'Pending',
      isDisputed: false,
      linkTo: `/loans/${loan.id}`,
    })),
    ...incoming.map((req) => ({
      id: req.id,
      resource: req.title,
      counterpartyLabel: `${req.counterparty.name} (Borrower)`,
      txDate: req.requestedDateLabel,
      dueOrReturned: req.proposedWindowLabel,
      status: req.status,
      condition: 'Pending',
      punctuality: 'Pending',
      isDisputed: false,
      linkTo: `/loans/${req.id}`,
    })),
    {
      id: 'TXN-3994',
      resource: 'Organic Chemistry Lab Manual',
      counterpartyLabel: 'Devon Brooks (Owner)',
      txDate: 'Nov 14',
      dueOrReturned: 'Nov 28 / Nov 28',
      status: 'Disputed',
      condition: 'Damaged (Appeal)',
      punctuality: 'On-time',
      isDisputed: true,
      linkTo: '/my-loans',
    },
  ]

  return {
    overallBadge: `${INITIAL_STUDENT_PROFILE.reputation.overall} ★ Overall · ${INITIAL_STUDENT_PROFILE.reputation.completedLoans} Verified Returns`,
    conditionScore: INITIAL_STUDENT_PROFILE.reputation.conditionScore,
    punctualityScore: INITIAL_STUDENT_PROFILE.reputation.punctualityScore,
    conditionBreakdown: [
      { label: 'Excellent', count: 19, boxClass: 'bg-success-container text-on-success-container' },
      { label: 'Good', count: 4, boxClass: 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface' },
      { label: 'Damaged', count: 1, boxClass: 'bg-warning-container text-on-warning-container' },
      { label: 'Lost', count: 0, boxClass: 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant' },
    ],
    punctualityBreakdown: [
      { label: 'On-time', count: 21, boxClass: 'bg-success-container text-on-success-container' },
      { label: 'Late (Approved Ext.)', count: 2, boxClass: 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface' },
      { label: 'Late (No Ext.)', count: 1, boxClass: 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container' },
    ],
    recentRatings: [
      {
        title: 'Macroeconomic Theory · Elena Rostova',
        quote: '"Returned spotless and right on schedule."',
        badge: 'Excellent · On-time · Dec 4',
      },
      {
        title: 'Linear Algebra Proofs · Lucas Chen',
        quote: '"Great communication during exam week."',
        badge: 'Excellent · On-time · Nov 19',
      },
    ],
    categories: [
      { name: 'Computer Science', label: '38% (7)', percent: 38, barClass: 'bg-light-primary dark:bg-dark-primary' },
      { name: 'Mathematics', label: '28% (5)', percent: 28, barClass: 'bg-light-primary-container dark:bg-dark-primary-container' },
      { name: 'Biology & Chemistry', label: '22% (4)', percent: 22, barClass: 'bg-light-secondary dark:bg-dark-secondary' },
      { name: 'Economics', label: '12% (2)', percent: 12, barClass: 'bg-light-tertiary dark:bg-dark-tertiary' },
    ],
    metrics,
    transactions,
  }
}
