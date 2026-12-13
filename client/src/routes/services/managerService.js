const INITIAL_USERS = [
  {
    id: 'usr-101',
    name: 'Jordan Alvarez',
    email: 'jordan.cs23@bitsathy.ac.in',
    department: 'CS',
    yearLabel: '3rd Year',
    verification: 'OTP Verified',
    status: 'Active',
    activeLoans: 2,
    sharedCount: 14,
    reportsCount: 0,
    lastNote: 'Good standing across 34 completed loans.',
  },
  {
    id: 'usr-102',
    name: 'Tomas Garcia',
    email: 'tomas.ec24@bitsathy.ac.in',
    department: 'Economics',
    yearLabel: '2nd Year',
    verification: 'OTP Verified',
    status: 'Restricted',
    activeLoans: 2,
    sharedCount: 3,
    reportsCount: 2,
    lastNote: '7-day borrowing hold triggered after 2 unreturned textbooks.',
  },
  {
    id: 'usr-103',
    name: 'Nadia Okafor',
    email: 'nadia.bio22@bitsathy.ac.in',
    department: 'Biology',
    yearLabel: '4th Year',
    verification: 'Pending OTP',
    status: 'Suspended',
    activeLoans: 0,
    sharedCount: 1,
    reportsCount: 3,
    lastNote: 'Suspended pending institutional OTP re-verification.',
  },
  {
    id: 'usr-104',
    name: 'Priya Nair',
    email: 'priya.chem23@bitsathy.ac.in',
    department: 'Chemistry',
    yearLabel: '3rd Year',
    verification: 'OTP Verified',
    status: 'Active',
    activeLoans: 1,
    sharedCount: 31,
    reportsCount: 0,
    lastNote: 'Top departmental contributor with 5.0 rating.',
  },
]

const INITIAL_REPORTED_RESOURCES = [
  {
    id: 'RES-812',
    title: 'ECON 305 Complete Publisher Test Bank PDF',
    category: 'Copyright',
    badgeLabel: 'Reported · Copyright',
    uploaderEmail: 'karthik.ec23@bitsathy.ac.in',
    courseCode: 'ECON 305',
    format: 'Digital PDF · 14.8 MB',
    reason: 'Unauthorized publisher solution manual.',
    reportedAt: '2026-12-07T08:15:00',
    status: 'Pending',
    previewExcerpt:
      'Flagged by 2 students: uploaded PDF matches restricted instructor test-bank numbering for Chapters 1–12.',
  },
  {
    id: 'RES-804',
    title: 'Calculus III Handwritten Notebook',
    category: 'Misleading',
    badgeLabel: 'Reported · Misleading',
    uploaderEmail: 'sneha.math23@bitsathy.ac.in',
    courseCode: 'MATH 251',
    format: 'Handwritten Notes · Spiral Binder',
    reason: 'Missing Chapters 4–6 advertised in listing.',
    reportedAt: '2026-12-06T15:30:00',
    status: 'Pending',
    previewExcerpt:
      'Borrower flagged incomplete syllabus coverage: pages jump from Section 3.4 directly to Appendix B.',
  },
  {
    id: 'RES-798',
    title: 'CS 301 Midterm 2024 Scanned Packet',
    category: 'Quality',
    badgeLabel: 'Reported · Low Legibility',
    uploaderEmail: 'arjun.cs24@bitsathy.ac.in',
    courseCode: 'CS 301',
    format: 'Digital PDF · 9.1 MB',
    reason: 'Blurry smartphone photos missing question prompts.',
    reportedAt: '2026-12-05T11:20:00',
    status: 'Pending',
    previewExcerpt:
      'Pages 3–7 are partially cropped and unreadable without OCR re-scan.',
  },
]

const INITIAL_DISPUTES = [
  {
    id: 'TXN-3994',
    resourceTitle: 'BIO 204 Lab Manual',
    category: 'Damaged Resource',
    status: 'Open',
    filedAt: '2026-12-06T18:10:00',
    lenderName: 'Devon Brooks',
    lenderEmail: 'devon.bio23@bitsathy.ac.in',
    lenderEvidence:
      'Submitted return photo showing water crease on back cover. Marked condition: Damaged.',
    borrowerName: 'Jordan Alvarez',
    borrowerEmail: 'jordan.cs23@bitsathy.ac.in',
    borrowerEvidence:
      'Submitted timestamped handover photo from Nov 14 showing pre-existing corner wear.',
    resolutionNotes: '',
  },
  {
    id: 'TXN-3941',
    resourceTitle: 'TI-84 Plus CE Graphing Calculator',
    category: 'Late Return',
    status: 'Open',
    filedAt: '2026-12-05T14:05:00',
    lenderName: 'Elena Rostova',
    lenderEmail: 'elena.ec22@bitsathy.ac.in',
    lenderEvidence:
      'Return confirmation delayed 4 days past agreed deadline despite 2 messaging reminders.',
    borrowerName: 'Tomas Garcia',
    borrowerEmail: 'tomas.ec24@bitsathy.ac.in',
    borrowerEvidence:
      'Requested 48-hour exam extension in chat; waited for Science Library desk confirmation.',
    resolutionNotes: '',
  },
  {
    id: 'TXN-3880',
    resourceTitle: 'Linear Algebra Proofs Notebook',
    category: 'Lost',
    status: 'Escalated',
    filedAt: '2026-12-03T10:30:00',
    lenderName: 'Lucas Chen',
    lenderEmail: 'lucas.math23@bitsathy.ac.in',
    lenderEvidence:
      'Borrower marked item misplaced near Engineering Quad study room.',
    borrowerName: 'Nadia Okafor',
    borrowerEmail: 'nadia.bio22@bitsathy.ac.in',
    borrowerEvidence:
      'Checked campus Lost & Found on Dec 4; awaiting library front-desk log verification.',
    resolutionNotes: 'Escalated to department coordinator for replacement check.',
  },
]

const INITIAL_RATING_APPEALS = [
  {
    id: 'TXN-3994',
    title: 'TXN-3994 · Organic Chemistry Lab Manual',
    participants: 'Lender: Devon Brooks → Borrower: Jordan Alvarez · Nov 28, 2026',
    status: 'Appeal Pending',
    conditionBadge: 'Marked: Damaged',
    selectedDecision: 'Override to Good (Pre-existing wear)',
    punctualityBadge: 'Marked: On-time',
    punctualityNote: 'Returned on agreed date (Nov 28). No moderation action required.',
    moderated: false,
  },
  {
    id: 'TXN-3912',
    title: 'TXN-3912 · Digital Logic Breadboard Kit',
    participants: 'Lender: Priya Nair → Borrower: Tomas Garcia · Nov 21, 2026',
    status: 'Under Review',
    conditionBadge: 'Marked: Fair (Missing jumper wires)',
    selectedDecision: 'Uphold Fair Condition Rating',
    punctualityBadge: 'Marked: 2 Days Late',
    punctualityNote: 'Late return confirmed by handover timestamp logs.',
    moderated: false,
  },
]

const INITIAL_MANAGERS = [
  { id: 'mgr-1', name: 'Dr. Rebecca Vance', email: 'rebecca.vance@bitsathy.ac.in', role: 'Lead Manager', active: true },
  { id: 'mgr-2', name: 'Mateo Alvarez', email: 'mateo.alvarez@bitsathy.ac.in', role: 'Moderator', active: true },
  { id: 'mgr-3', name: 'Prof. Linnea Cho', email: 'linnea.cho@bitsathy.ac.in', role: 'Moderator', active: true },
]

const INITIAL_GOVERNANCE_POLICY = {
  maxPdfSizeMb: 25,
  enforceInstitutionalOtp: true,
  sessionAuditLogging: true,
  requireEvidenceForDamageDisputes: true,
}

const INITIAL_AUDIT_ENTRIES = [
  {
    id: 'AUD-948',
    tsSort: '2026-12-07T06:34:00',
    timestamp: 'Dec 07, 06:34 AM',
    ageGroup: '24h',
    user: 'Dr. R. Vance',
    role: 'Manager',
    action: 'Restrict Account',
    category: 'User Management',
    entity: 'tomas.ec24@bitsathy.ac.in',
    description: 'Placed 7-day borrowing restriction due to 2 overdue textbooks.',
    status: 'Success',
  },
  {
    id: 'AUD-947',
    tsSort: '2026-12-07T05:52:00',
    timestamp: 'Dec 07, 05:52 AM',
    ageGroup: '24h',
    user: 'M. Alvarez',
    role: 'Manager',
    action: 'Remove Resource',
    category: 'Resource Management',
    entity: 'ECON305_Final_2025.pdf',
    description: 'Removed copyrighted exam scan following department flag (RPT-214).',
    status: 'Success',
  },
  {
    id: 'AUD-946',
    tsSort: '2026-12-07T04:18:00',
    timestamp: 'Dec 07, 04:18 AM',
    ageGroup: '24h',
    user: 'kiran.cs24@bitsathy.ac.in',
    role: 'Student',
    action: 'OTP Verification Failed',
    category: 'Authentication',
    entity: 'Session #88219',
    description: '3 consecutive expired OTP attempts from campus Wi-Fi subnet.',
    status: 'Failed',
  },
  {
    id: 'AUD-945',
    tsSort: '2026-12-06T19:40:00',
    timestamp: 'Dec 06, 07:40 PM',
    ageGroup: '7d',
    user: 'System Scheduler',
    role: 'System',
    action: 'Overdue Escalation',
    category: 'Borrowing Transactions',
    entity: 'LN-4091 · MATH 240',
    description: 'Marked loan LN-4091 overdue (5 days past due date) and notified borrower.',
    status: 'Warning',
  },
  {
    id: 'AUD-944',
    tsSort: '2026-12-06T16:15:00',
    timestamp: 'Dec 06, 04:15 PM',
    ageGroup: '7d',
    user: 'Dr. R. Vance',
    role: 'Manager',
    action: 'Resolve Rating Appeal',
    category: 'Ratings',
    entity: 'RTG-308 · Jordan A.',
    description: 'Upheld punctuality score after verified library handover receipt.',
    status: 'Success',
  },
  {
    id: 'AUD-943',
    tsSort: '2026-12-06T11:05:00',
    timestamp: 'Dec 06, 11:05 AM',
    ageGroup: '7d',
    user: 'Dr. R. Vance',
    role: 'Manager',
    action: 'Update Domain Policy',
    category: 'Platform Settings',
    entity: 'bitsathy.ac.in',
    description: 'Updated maximum PDF upload limit from 20 MB to 25 MB.',
    status: 'Success',
  },
  {
    id: 'AUD-942',
    tsSort: '2026-11-29T14:22:00',
    timestamp: 'Nov 29, 02:22 PM',
    ageGroup: '30d',
    user: 'Prof. L. Cho',
    role: 'Manager',
    action: 'Dismiss Resource Report',
    category: 'Resource Management',
    entity: 'RES-781 · Linear Algebra Notes',
    description: 'Verified uploader authorship and cleared duplicate copyright flag.',
    status: 'Success',
  },
]

let usersStore = INITIAL_USERS.map((item) => ({ ...item }))
let resourcesStore = INITIAL_REPORTED_RESOURCES.map((item) => ({ ...item }))
let disputesStore = INITIAL_DISPUTES.map((item) => ({ ...item }))
let ratingAppealsStore = INITIAL_RATING_APPEALS.map((item) => ({ ...item }))
let managersStore = INITIAL_MANAGERS.map((item) => ({ ...item }))
let policyStore = { ...INITIAL_GOVERNANCE_POLICY }
let auditStore = INITIAL_AUDIT_ENTRIES.map((item) => ({ ...item }))
let nextAuditNumber = 949

function appendPreviewAudit({ action, category, entity, description, status = 'Success' }) {
  const now = new Date()
  const entry = {
    id: `AUD-${nextAuditNumber}`,
    tsSort: now.toISOString(),
    timestamp: 'Today (Preview)',
    ageGroup: '24h',
    user: 'Dr. R. Vance',
    role: 'Manager',
    action,
    category,
    entity,
    description: `[Local Preview] ${description}`,
    status,
  }
  nextAuditNumber += 1
  auditStore = [entry, ...auditStore]
  return entry
}

export function getManagerOverviewData() {
  const pendingReports = resourcesStore.filter((r) => r.status === 'Pending').length
  const openDisputes = disputesStore.filter((d) => d.status !== 'Resolved').length
  const suspendedCount = usersStore.filter((u) => u.status === 'Suspended').length

  return {
    kpis: [
      { label: 'Registered Students', value: '1,482', toneClass: 'text-light-on-surface dark:text-dark-on-surface' },
      { label: 'Verified (Institutional OTP)', value: '1,419', toneClass: 'text-success dark:text-success-container' },
      { label: 'Total Resources', value: String(864 - resourcesStore.filter((r) => r.status === 'Removed').length), toneClass: 'text-light-on-surface dark:text-dark-on-surface' },
      { label: 'Active Transactions', value: String(127 - suspendedCount + 1), toneClass: 'text-light-primary dark:text-dark-primary' },
      { label: 'Pending Reports', value: String(pendingReports), toneClass: 'text-warning dark:text-warning-container' },
      { label: 'Open Disputes', value: String(openDisputes), toneClass: 'text-light-error dark:text-dark-error' },
    ],
    growthSeries: [
      { month: 'Sep', usersPct: 45, resourcesPct: 35, usersCount: 310, resourcesCount: 185 },
      { month: 'Oct', usersPct: 62, resourcesPct: 52, usersCount: 440, resourcesCount: 290 },
      { month: 'Nov', usersPct: 82, resourcesPct: 74, usersCount: 590, resourcesCount: 410 },
      { month: 'Dec', usersPct: 95, resourcesPct: 88, usersCount: 712, resourcesCount: 520 },
    ],
    healthTrends: [
      {
        label: 'Completed Transactions',
        valueLabel: '94.2% (1,184)',
        percent: 94,
        textClass: 'text-success dark:text-success-container',
        barClass: 'bg-success',
      },
      {
        label: 'Overdue Transactions',
        valueLabel: '4.6% (58)',
        percent: 12,
        textClass: 'text-warning dark:text-warning-container',
        barClass: 'bg-warning',
      },
      {
        label: 'Reports & Disputes Rate',
        valueLabel: '1.2% (15)',
        percent: 5,
        textClass: 'text-light-error dark:text-dark-error',
        barClass: 'bg-light-error dark:bg-dark-error',
      },
    ],
    recentActivity: auditStore.slice(0, 4),
  }
}

export function getManagedUsers() {
  return usersStore.map((u) => ({ ...u }))
}

export function updateManagedUserStatus(userId, nextStatus) {
  const target = usersStore.find((u) => u.id === userId)
  if (!target) return getManagedUsers()

  usersStore = usersStore.map((u) =>
    u.id === userId
      ? {
          ...u,
          status: nextStatus,
          lastNote: `Local preview status changed to ${nextStatus}.`,
        }
      : u,
  )

  appendPreviewAudit({
    action:
      nextStatus === 'Active'
        ? 'Restore Account'
        : nextStatus === 'Restricted'
          ? 'Restrict Account'
          : 'Suspend Account',
    category: 'User Management',
    entity: target.email,
    description: `Changed preview standing for ${target.name} to ${nextStatus}.`,
    status: nextStatus === 'Suspended' ? 'Warning' : 'Success',
  })

  return getManagedUsers()
}

export function getReportedResources() {
  return resourcesStore.map((r) => ({ ...r }))
}

export function moderateReportedResource(resourceId, decision) {
  const target = resourcesStore.find((r) => r.id === resourceId)
  if (!target) return getReportedResources()

  const nextStatus = decision === 'remove' ? 'Removed' : 'Dismissed'
  resourcesStore = resourcesStore.map((r) =>
    r.id === resourceId ? { ...r, status: nextStatus } : r,
  )

  appendPreviewAudit({
    action: decision === 'remove' ? 'Remove Resource' : 'Dismiss Resource Report',
    category: 'Resource Management',
    entity: `${target.id} · ${target.title}`,
    description:
      decision === 'remove'
        ? `Marked reported resource ${target.id} as Removed in local preview.`
        : `Dismissed report on ${target.id} in local preview.`,
    status: 'Success',
  })

  return getReportedResources()
}

export function getManagedDisputes() {
  return disputesStore.map((d) => ({ ...d }))
}

export function resolveManagedDispute(disputeId, decision, notes) {
  const target = disputesStore.find((d) => d.id === disputeId)
  if (!target) return getManagedDisputes()

  const nextStatus = decision === 'escalate' ? 'Escalated' : 'Resolved'
  disputesStore = disputesStore.map((d) =>
    d.id === disputeId
      ? { ...d, status: nextStatus, resolutionNotes: notes.trim() }
      : d,
  )

  appendPreviewAudit({
    action: decision === 'escalate' ? 'Escalate Dispute' : 'Resolve Dispute',
    category: 'Borrowing Transactions',
    entity: `${target.id} · ${target.resourceTitle}`,
    description: notes.trim(),
    status: decision === 'escalate' ? 'Warning' : 'Success',
  })

  return getManagedDisputes()
}

export function getRatingAppeals() {
  return ratingAppealsStore.map((a) => ({ ...a }))
}

export function recordRatingModerationDecision(appealId, decision) {
  const target = ratingAppealsStore.find((a) => a.id === appealId)
  if (!target) return getRatingAppeals()

  ratingAppealsStore = ratingAppealsStore.map((a) =>
    a.id === appealId
      ? {
          ...a,
          selectedDecision: decision,
          status: 'Moderated (Preview)',
          moderated: true,
        }
      : a,
  )

  appendPreviewAudit({
    action: 'Resolve Rating Appeal',
    category: 'Ratings',
    entity: target.id,
    description: `Recorded moderation decision "${decision}" while preserving original rating history.`,
    status: 'Success',
  })

  return getRatingAppeals()
}

export function getManagerGovernanceState() {
  return {
    profile: {
      initials: 'DR',
      name: 'Dr. Rebecca Vance',
      email: 'rebecca.vance@bitsathy.ac.in',
      role: 'Lead Manager',
    },
    managers: managersStore.map((m) => ({ ...m })),
    policy: { ...policyStore },
  }
}

export function validateInstitutionalManagerEmail(email) {
  const trimmed = String(email || '').trim().toLowerCase()
  if (!trimmed) {
    return { valid: false, error: 'Institutional email is required.' }
  }
  const emailPattern = /^[a-z0-9._%+-]+@bitsathy\.ac\.in$/
  if (!emailPattern.test(trimmed)) {
    return {
      valid: false,
      error: 'Only verified @bitsathy.ac.in accounts can be appointed.',
    }
  }
  if (managersStore.some((m) => m.email.toLowerCase() === trimmed)) {
    return {
      valid: false,
      error: 'This institutional account is already on the authorized manager list.',
    }
  }
  return { valid: true, error: '' }
}

export function appointPreviewManager(email) {
  const cleaned = String(email || '').trim().toLowerCase()
  const localPart = cleaned.split('@')[0] || 'peer.manager'
  const displayName = localPart
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(' ')

  const created = {
    id: `mgr-${Date.now()}`,
    name: `${displayName} (Preview Invite)`,
    email: cleaned,
    role: 'Moderator',
    active: true,
  }
  managersStore = [...managersStore, created]

  appendPreviewAudit({
    action: 'Appoint Peer Manager',
    category: 'Platform Settings',
    entity: cleaned,
    description: `Simulated manager invitation for ${cleaned} in frontend preview.`,
    status: 'Success',
  })

  return getManagerGovernanceState()
}

export function updateGovernancePolicyPreview(nextPolicy) {
  policyStore = { ...policyStore, ...nextPolicy }
  appendPreviewAudit({
    action: 'Update Domain Policy',
    category: 'Platform Settings',
    entity: 'bitsathy.ac.in',
    description: `Updated preview PDF upload limit to ${policyStore.maxPdfSizeMb} MB.`,
    status: 'Success',
  })
  return getManagerGovernanceState()
}

export function getAuditEntries() {
  return auditStore.map((entry) => ({ ...entry }))
}

export function buildAuditCsv(entries) {
  const headers = ['ID', 'Timestamp', 'User', 'Role', 'Action', 'Category', 'Entity', 'Status', 'Description']
  const escapeCsv = (value) => `"${String(value || '').replace(/"/g, '""')}"`
  const rows = entries.map((e) =>
    [e.id, e.timestamp, e.user, e.role, e.action, e.category, e.entity, e.status, e.description]
      .map(escapeCsv)
      .join(','),
  )
  return [headers.join(','), ...rows].join('\n')
}
