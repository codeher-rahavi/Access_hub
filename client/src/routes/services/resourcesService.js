export const RESOURCE_DEPARTMENTS = [
  'Computer Science',
  'Biology & Chemistry',
  'Mathematics',
  'Economics',
]

export const RESOURCE_ACADEMIC_YEARS = [
  '1st & 2nd Year',
  '3rd & 4th Year',
  'Graduate',
]

export const MOCK_RESOURCES = [
  {
    id: 'intro-to-algorithms',
    format: 'physical',
    category: 'Physical Book',
    typeLabel: 'Physical Book',
    typeIcon: 'menu_book',
    headerTone: 'secondary',
    accessMode: 'physical',
    courseCode: 'CS 301',
    department: 'Computer Science',
    academicYear: '3rd & 4th Year',
    yearLabel: '3rd Year',
    title: 'Introduction to Algorithms',
    fullTitle: 'Introduction to Algorithms (CLRS, 4th Edition)',
    editionOrMeta: '4th Ed. · 14-day loan',
    detailMeta: 'Hardcover Textbook · 1,312 pages · 14-day standard loan',
    summary: 'Hardcover in near-mint condition. Pickup near Engineering Quad.',
    description:
      'Near-mint hardcover copy used for CS 301 Data Structures & Algorithms. Clean pages with no highlighting. Includes printed bookmark with asymptotic complexity cheat-sheet. Available for in-person campus handover near the Engineering Quad.',
    attr2Label: 'Condition',
    attr2Value: 'Near-Mint Hardcover',
    attr3Label: 'Coordination',
    attr3Value: 'Dual Handover & Return',
    availability: 'available',
    availabilityLabel: 'Available Now',
    availabilityTone: 'success',
    coverImage:
      'https://lh3.googleusercontent.com/aida/ALJJyrCul5qz0W90JqQ69tEqfmN7PoOGY8oRWXJECc2No0oydZJBjNcyIyvz5sF3RQaJV90KhQJCKaL1pPPbYHvD9dLejqljtTXHEXJ07YcgTfzmnBOmXO_js6gWXA0lsa0-7q0m6jm4mrWArpoVi0dVC5cPtHUvtg77cMqwAQ87uqezxHCk8buPYUnlBBuNR3POVXDNsiEwyCgDBIYRMLSK2ZaCPCO5mv5wh-Wb1NzKPKHb69GDzIzTZq1ckcnFw2jH_Q',
    coverAlt: 'Front cover of Introduction to Algorithms',
    owner: {
      name: 'Maya Krishnan',
      initials: 'MK',
      departmentShort: 'CS',
      yearLabel: '4th Year',
      domain: 'bitsathy.ac.in',
      rating: 4.9,
      activityLabel: '18 loans',
      punctuality: '100% on-time',
    },
    createdAt: '2026-12-06',
  },
  {
    id: 'organic-chemistry-mechanisms',
    format: 'digital',
    category: 'Digital PDF',
    typeLabel: 'Digital PDF',
    typeIcon: 'picture_as_pdf',
    headerTone: 'primary',
    accessMode: 'digital-download',
    courseCode: 'CHEM 212',
    department: 'Biology & Chemistry',
    academicYear: '1st & 2nd Year',
    yearLabel: '2nd Year',
    title: 'Organic Chemistry Mechanisms',
    fullTitle: 'Organic Chemistry Reaction Mechanisms — Midterm 2 Guide',
    editionOrMeta: '28 pages · 4.2 MB',
    detailMeta: 'Digital PDF · 28 pages · 4.2 MB',
    summary: 'Annotated synthesis pathways and practice problems for Midterm 2.',
    description:
      'Comprehensive reaction mechanism sheets covering SN1, SN2, E1, and E2 pathways with solvent trend tables and 15 worked midterm practice problems.',
    attr2Label: 'Access Permission',
    attr2Value: 'Downloadable PDF',
    attr3Label: 'AI Tutor',
    attr3Value: 'Enabled for Q&A',
    availability: 'available',
    availabilityLabel: 'Instant Access',
    availabilityTone: 'success',
    coverImage: null,
    coverAlt: '',
    owner: {
      name: 'Priya Nair',
      initials: 'PN',
      departmentShort: 'CHEM',
      yearLabel: '3rd Year',
      domain: 'bitsathy.ac.in',
      rating: 5.0,
      activityLabel: '31 shares',
      punctuality: '100% on-time',
    },
    createdAt: '2026-12-07',
  },
  {
    id: 'linear-algebra-proofs',
    format: 'physical',
    category: 'Handwritten Notes',
    typeLabel: 'Handwritten Notes',
    typeIcon: 'edit_note',
    headerTone: 'tertiary',
    accessMode: 'physical',
    courseCode: 'MATH 240',
    department: 'Mathematics',
    academicYear: '1st & 2nd Year',
    yearLabel: '2nd Year',
    title: 'Linear Algebra Proofs',
    fullTitle: 'Linear Algebra Proofs & Diagonalization Notebook',
    editionOrMeta: 'Bound Notebook · 7-day loan',
    detailMeta: 'Bound Notebook · 96 pages · 7-day standard loan',
    summary: "Color-coded lecture notes from Prof. Patel's Fall seminar.",
    description:
      'Handwritten proof walkthroughs for vector spaces, eigenvalues, orthogonal projections, and spectral decomposition with margin summaries.',
    attr2Label: 'Condition',
    attr2Value: 'Clean Bound Notebook',
    attr3Label: 'Coordination',
    attr3Value: 'Dual Handover & Return',
    availability: 'available',
    availabilityLabel: 'Available Now',
    availabilityTone: 'success',
    coverImage: null,
    coverAlt: '',
    owner: {
      name: 'Lucas Chen',
      initials: 'LC',
      departmentShort: 'MATH',
      yearLabel: '3rd Year',
      domain: 'bitsathy.ac.in',
      rating: 4.8,
      activityLabel: '12 loans',
      punctuality: '98% on-time',
    },
    createdAt: '2026-12-04',
  },
  {
    id: 'macroeconomic-theory',
    format: 'physical',
    category: 'Physical Book',
    typeLabel: 'Physical Book',
    typeIcon: 'menu_book',
    headerTone: 'secondary',
    accessMode: 'physical',
    courseCode: 'ECON 305',
    department: 'Economics',
    academicYear: '3rd & 4th Year',
    yearLabel: '3rd Year',
    title: 'Macroeconomic Theory',
    fullTitle: 'Macroeconomic Theory & Policy (3rd Edition)',
    editionOrMeta: '3rd Ed. · 14-day loan',
    detailMeta: 'Paperback Textbook · 640 pages · 14-day standard loan',
    summary: 'Paperback with clean margins. Hand-off at Main Library Lobby.',
    description:
      'Paperback edition covering IS-LM dynamics, monetary policy rules, and open-economy growth models. Currently on loan and due back Dec 10.',
    attr2Label: 'Condition',
    attr2Value: 'Good Paperback',
    attr3Label: 'Coordination',
    attr3Value: 'Waitlist · Due Dec 10',
    availability: 'due_soon',
    availabilityLabel: 'Due Back Dec 10',
    availabilityTone: 'warning',
    coverImage:
      'https://lh3.googleusercontent.com/aida/ALJJyrAJfZeQCpL7mymXm2GnV7HrCIB8-a4f2IAr_PF_MG26UJMRO57n6sK2iS7BeAM4pEHsURa-KwbA_D2AbfXCV2ftkTlLj3hoIDTF7Z-4JYZTipozL7JPWwKLIV-jUpOn51dBkNeT2f9knZRhm8m8XTlLMU0niZTk7vXWUaMlBZKg2dddSYiH2GAIzL4kcy_sIGsuf-4b7bb2wac10ZIUZv2btZKOZRJcYjWJ2MXiegvTkoi4nYudcHulH1jt74y2',
    coverAlt: 'Front cover of Macroeconomic Theory',
    owner: {
      name: 'Elena Rostova',
      initials: 'ER',
      departmentShort: 'ECON',
      yearLabel: '4th Year',
      domain: 'bitsathy.ac.in',
      rating: 4.9,
      activityLabel: '22 loans',
      punctuality: '100% on-time',
    },
    createdAt: '2026-12-02',
  },
  {
    id: 'operating-systems-locks',
    format: 'digital',
    category: 'Digital PDF',
    typeLabel: 'Digital PDF',
    typeIcon: 'picture_as_pdf',
    headerTone: 'primary',
    accessMode: 'digital-view',
    courseCode: 'CS 410',
    department: 'Computer Science',
    academicYear: '3rd & 4th Year',
    yearLabel: '4th Year',
    title: 'Operating Systems Locks',
    fullTitle: 'CS 410 Concurrency, Locks & Deadlock Study Guide',
    editionOrMeta: '42 pages · 6.8 MB',
    detailMeta: 'Digital PDF · 42 pages · 6.8 MB',
    summary: 'Complete mutex, semaphore, and deadlock study guide with diagrams.',
    description:
      'View-only concurrency reference covering spinlocks, mutex ownership, binary/counting semaphores, priority inversion, and deadlock prevention graphs.',
    attr2Label: 'Access Permission',
    attr2Value: 'View-only (No Download)',
    attr3Label: 'AI Tutor',
    attr3Value: 'Enabled for Q&A',
    availability: 'available',
    availabilityLabel: 'Instant Access',
    availabilityTone: 'success',
    coverImage: null,
    coverAlt: '',
    owner: {
      name: 'Marcus Vance',
      initials: 'MV',
      departmentShort: 'CS',
      yearLabel: 'Graduate',
      domain: 'bitsathy.ac.in',
      rating: 4.7,
      activityLabel: '9 shares',
      punctuality: '96% on-time',
    },
    createdAt: '2026-12-05',
  },
  {
    id: 'cell-biology-lab-sketches',
    format: 'physical',
    category: 'Handwritten Notes',
    typeLabel: 'Handwritten Notes',
    typeIcon: 'edit_note',
    headerTone: 'tertiary',
    accessMode: 'physical',
    courseCode: 'BIO 118',
    department: 'Biology & Chemistry',
    academicYear: '1st & 2nd Year',
    yearLabel: '1st Year',
    title: 'Cell Biology Lab Sketches',
    fullTitle: 'Cell Biology Lab Sketches & Staining Checklists',
    editionOrMeta: 'Spiral Binder · 7-day loan',
    detailMeta: 'Spiral Binder · 64 pages · 7-day standard loan',
    summary: 'Labeled organelle drawings and staining protocol checklists.',
    description:
      'High-detail anatomical sketches of eukaryotic organelles, Gram staining steps, and microscopy calibration notes prepared for BIO 118 lab practicals.',
    attr2Label: 'Condition',
    attr2Value: 'Spiral Binder · Clean',
    attr3Label: 'Coordination',
    attr3Value: 'Dual Handover & Return',
    availability: 'available',
    availabilityLabel: 'Available Now',
    availabilityTone: 'success',
    coverImage: null,
    coverAlt: '',
    owner: {
      name: 'Hannah Kim',
      initials: 'HK',
      departmentShort: 'BIO',
      yearLabel: '2nd Year',
      domain: 'bitsathy.ac.in',
      rating: 5.0,
      activityLabel: '15 loans',
      punctuality: '100% on-time',
    },
    createdAt: '2026-12-03',
  },
]

let localResources = [...MOCK_RESOURCES]

function toSlug(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function mapAcademicYearBucket(yearLabel) {
  if (yearLabel === '1st Year' || yearLabel === '2nd Year') return '1st & 2nd Year'
  if (yearLabel === 'Graduate') return 'Graduate'
  return '3rd & 4th Year'
}

export function getMockResources() {
  return localResources
}

export function getMockResourceById(resourceId) {
  return localResources.find((item) => item.id === resourceId) || null
}

export function createLocalSharedResource({
  format = 'digital',
  resourceType = 'Notes',
  title,
  category = 'Computer Science',
  courseCode = 'CS 301',
  yearLabel = '3rd Year',
  editionOrTerm = 'Fall 2026',
  description,
  condition = 'Excellent / Near-Mint',
  lendingDuration = '14 days',
  accessPermission = 'Downloadable',
  visibility = 'Campus-wide (bitsathy.ac.in)',
  availableImmediately = true,
  authorName = 'Jordan A.',
  fileName = '',
  fileSizeLabel = '4.2 MB',
  coverImage = null,
}) {
  const isPhysical = format === 'physical'
  const baseSlug = toSlug(title || 'campus-resource') || 'campus-resource'
  const id = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`
  const isDownloadable = accessPermission.toLowerCase().includes('download')
  const accessMode = isPhysical
    ? 'physical'
    : isDownloadable
      ? 'digital-download'
      : 'digital-view'

  const typeIcon = isPhysical
    ? resourceType.toLowerCase().includes('note')
      ? 'edit_note'
      : 'menu_book'
    : 'picture_as_pdf'

  const headerTone = isPhysical
    ? resourceType.toLowerCase().includes('note')
      ? 'tertiary'
      : 'secondary'
    : 'primary'

  const newResource = {
    id,
    format,
    category: isPhysical ? resourceType : 'Digital PDF',
    typeLabel: isPhysical ? resourceType : 'Digital PDF',
    typeIcon,
    headerTone,
    accessMode,
    courseCode: (courseCode || 'GEN 101').toUpperCase(),
    department: category || 'Computer Science',
    academicYear: mapAcademicYearBucket(yearLabel),
    yearLabel,
    title: title.trim(),
    fullTitle: title.trim(),
    editionOrMeta: isPhysical
      ? `${editionOrTerm || 'Standard'} · ${lendingDuration} loan`
      : `${fileSizeLabel || 'PDF'} · ${isDownloadable ? 'Downloadable' : 'View-only'}`,
    detailMeta: isPhysical
      ? `${resourceType} · ${lendingDuration} standard loan`
      : `Digital PDF · ${fileSizeLabel || 'PDF'} · ${fileName || 'Document'}`,
    summary: description.trim(),
    description: `${description.trim()} (${visibility})`,
    attr2Label: isPhysical ? 'Condition' : 'Access Permission',
    attr2Value: isPhysical
      ? condition
      : isDownloadable
        ? 'Downloadable PDF'
        : 'View-only (No Download)',
    attr3Label: isPhysical ? 'Coordination' : 'AI Tutor',
    attr3Value: isPhysical ? 'Dual Handover & Return' : 'Enabled for Q&A',
    availability: availableImmediately ? 'available' : 'due_soon',
    availabilityLabel: isPhysical
      ? availableImmediately
        ? 'Available Now'
        : 'Scheduled Later'
      : 'Instant Access',
    availabilityTone: availableImmediately ? 'success' : 'warning',
    coverImage: isPhysical ? coverImage : null,
    coverAlt: isPhysical && coverImage ? `Front cover of ${title.trim()}` : '',
    owner: {
      name: authorName.trim() || 'Student Contributor',
      initials: (authorName.trim() || 'SC')
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || '')
        .join(''),
      departmentShort: (courseCode || 'CS').split(/\s+/)[0].toUpperCase(),
      yearLabel,
      domain: 'bitsathy.ac.in',
      rating: 4.9,
      activityLabel: isPhysical ? '1 loan' : '1 share',
      punctuality: '100% on-time',
    },
    createdAt: new Date().toISOString().slice(0, 10),
  }

  localResources = [newResource, ...localResources]
  return newResource
}
