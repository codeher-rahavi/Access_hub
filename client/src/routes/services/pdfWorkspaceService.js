import { getMockResourceById } from './resourcesService'

const DOCUMENT_BLUEPRINTS = {
  'organic-chemistry-mechanisms': {
    fileName: 'CHEM212_Reaction_Mechanisms.pdf',
    totalPages: 28,
    fileSize: '4.2 MB',
    publishedLabel: 'Nov 24, 2026',
    defaultPage: 4,
    defaultBookmarks: [4, 22],
    suggestedPrompts: [
      {
        label: 'Explain protic trend',
        prompt: 'Why does I- beat F- in polar protic solvents?',
      },
      {
        label: 'Practice questions',
        prompt: 'Give me 2 SN1 vs SN2 practice questions from this PDF',
      },
    ],
    initialMessages: [
      {
        id: 'pdf-msg-1',
        sender: 'user',
        text: 'Why does DMSO flip the halide nucleophilicity order compared to water?',
      },
      {
        id: 'pdf-msg-2',
        sender: 'tutor',
        sourceLabel: 'Source: p. 4 · §1.2',
        sourcePage: 4,
        text: 'Water is polar protic and tightly solvates small F⁻ ions via hydrogen bonds, slowing them down. DMSO is polar aprotic—it cannot hydrogen-bond to anions, leaving F⁻ unencumbered and most reactive.',
      },
    ],
    outline: [
      { id: 'sec-1', title: '1. SN1 vs. SN2 Fundamentals', page: 1 },
      { id: 'sec-1-2', title: '1.2 Nucleophile Strength & Solvents', page: 4 },
      { id: 'sec-2', title: '2. E1 & E2 Elimination Pathways', page: 9 },
      { id: 'sec-3', title: '3. Alkene Addition Reactions', page: 16 },
      { id: 'sec-4', title: '4. Midterm Practice Problems', page: 22 },
    ],
    pagesByNumber: {
      1: {
        sectionTitle: '1. SN1 vs. SN2 Fundamentals',
        paragraphs: [
          'Nucleophilic substitution reactions proceed through two primary mechanistic extremes: concerted bimolecular attack (SN2) and stepwise carbocation formation (SN1).',
          'SN2 reactions display second-order kinetics (Rate = k[Substrate][Nucleophile]), undergo complete Walden inversion at the stereocenter, and prefer methyl or primary alkyl halides.',
        ],
        calloutTitle: 'Mechanism Comparison Snapshot',
        calloutLines: [
          'SN2: Concerted backside attack · 100% inversion · favored by strong nucleophiles',
          'SN1: Two-step carbocation intermediate · racemization · favored by 3° substrates',
        ],
      },
      4: {
        sectionTitle: '1.2 Nucleophile Strength & Solvent Effects',
        paragraphs: [
          'In bimolecular nucleophilic substitution (SN2), the rate depends on both substrate sterics and nucleophile concentration. Polar protic solvents (such as H2O or MeOH) form hydrogen-bonding cages around small anions, reducing their effective nucleophilicity.',
          'Conversely, SN1 reactions proceed through a planar carbocation intermediate and are accelerated by polar protic solvents that stabilize both the carbocation and the departing leaving group via ion-dipole interactions.',
        ],
        calloutTitle: 'Key Trend: Halide Nucleophilicity',
        calloutLines: [
          'Polar protic solvent: I⁻ > Br⁻ > Cl⁻ > F⁻',
          'Polar aprotic (DMSO): F⁻ > Cl⁻ > Br⁻ > I⁻',
        ],
      },
      9: {
        sectionTitle: '2. E1 & E2 Elimination Pathways',
        paragraphs: [
          'E2 elimination is a concerted single-step beta-hydrogen abstraction requiring anti-periplanar geometry between the departing leaving group and the beta-proton.',
          'Bulky non-nucleophilic bases such as potassium tert-butoxide shift selectivity toward the less substituted Hofmann alkene due to steric hindrance.',
        ],
        calloutTitle: 'Zaitsev vs. Hofmann Regioselectivity',
        calloutLines: [
          'Small strong base (NaOEt): Major Zaitsev (more substituted) alkene',
          'Bulky base (t-BuOK): Major Hofmann (less substituted) alkene',
        ],
      },
      16: {
        sectionTitle: '3. Alkene Addition Reactions',
        paragraphs: [
          'Electrophilic addition of HX across an unsymmetrical alkene follows Markovnikov regioselectivity when proceeding through the more substituted carbocation intermediate.',
          'Peroxide-initiated HBr addition reverses this selectivity via a radical chain mechanism, placing bromine at the less substituted carbon.',
        ],
        calloutTitle: 'Stereochemical Outcome Checkpoints',
        calloutLines: [
          'Hydroboration-oxidation (BH3, H2O2/NaOH): Syn, anti-Markovnikov alcohol',
          'Halogenation (Br2 in CH2Cl2): Anti addition via cyclic bromonium ion',
        ],
      },
      22: {
        sectionTitle: '4. Midterm Practice Problems',
        paragraphs: [
          'Problem 4.1: Predict the major product when (R)-2-bromobutane reacts with NaCN in DMSO. Identify both stereochemical configuration and rate law.',
          'Problem 4.2: Compare solvolysis rates of tert-butyl chloride in 80% aqueous ethanol versus anhydrous acetone and justify via carbocation solvation.',
        ],
        calloutTitle: 'Midterm Study Checklist',
        calloutLines: [
          'Check substrate degree (1°, 2°, 3°) before evaluating nucleophile/base strength',
          'Verify polar protic vs. polar aprotic solvent effects on halide reactivity',
        ],
      },
    },
  },
  'operating-systems-locks': {
    fileName: 'OS_Concurrency_Notes.pdf',
    totalPages: 42,
    fileSize: '6.8 MB',
    publishedLabel: 'Nov 19, 2026',
    defaultPage: 14,
    defaultBookmarks: [14, 18],
    suggestedPrompts: [
      {
        label: 'Mutex vs Semaphore',
        prompt: 'What is the ownership difference between mutexes and binary semaphores?',
      },
      {
        label: 'Deadlock prevention',
        prompt: 'How does lock ordering prevent circular wait deadlock?',
      },
    ],
    initialMessages: [
      {
        id: 'os-msg-1',
        sender: 'user',
        text: 'How does a mutex differ from a binary semaphore in Section 3?',
      },
      {
        id: 'os-msg-2',
        sender: 'tutor',
        sourceLabel: 'Source: p. 14 · §3.2',
        sourcePage: 14,
        text: 'A mutex enforces strict thread ownership—only the thread that acquired the lock can release it—whereas a binary semaphore supports cross-thread signaling without ownership.',
      },
    ],
    outline: [
      { id: 'os-1', title: '1. Threads & Race Conditions', page: 1 },
      { id: 'os-2', title: '3.2 Mutexes & Ownership', page: 14 },
      { id: 'os-3', title: '3.4 Counting & Binary Semaphores', page: 16 },
      { id: 'os-4', title: '3.5 Deadlocks & Coffman Conditions', page: 18 },
      { id: 'os-5', title: '4. Lock-Free Queues Overview', page: 29 },
    ],
    pagesByNumber: {
      1: {
        sectionTitle: '1. Threads & Critical Sections',
        paragraphs: [
          'Shared memory threads reduce context-switch overhead compared to separate processes, but unsynchronized read-modify-write sequences create race conditions.',
          'Every synchronization primitive preserves mutual exclusion, progress, and bounded waiting around critical sections.',
        ],
        calloutTitle: 'Critical Section Requirements',
        calloutLines: [
          'Mutual exclusion: At most one thread executes inside the critical section',
          'Bounded waiting: A waiting thread must eventually enter without starvation',
        ],
      },
      14: {
        sectionTitle: '3.2 Mutexes & Strict Ownership',
        paragraphs: [
          'A mutex (mutual exclusion lock) tracks the owning thread identifier. Only the acquiring thread may call unlock(), enabling kernel priority inheritance when a high-priority waiter blocks.',
          'Spinlocks busy-wait on multi-core systems for ultra-short critical sections, whereas sleeping mutexes yield the CPU core on contention.',
        ],
        calloutTitle: 'Mutex vs. Spinlock Rule of Thumb',
        calloutLines: [
          'Short lock hold (< context switch cost) on multi-core: Spinlock',
          'Longer critical sections or single-core CPUs: Blocking Mutex',
        ],
      },
      16: {
        sectionTitle: '3.4 Counting & Binary Semaphores',
        paragraphs: [
          'Semaphores maintain an atomic integer counter manipulated via wait() (P) and post() (V). Unlike mutexes, semaphores have no notion of thread ownership.',
          'One worker thread or interrupt handler can call post() to wake a consumer thread waiting on wait().',
        ],
        calloutTitle: 'Producer-Consumer Pattern',
        calloutLines: [
          'emptySlots initialized to N · fullSlots initialized to 0',
          'Mutex guards buffer index updates inside critical section',
        ],
      },
      18: {
        sectionTitle: '3.5 Deadlocks & Coffman Conditions',
        paragraphs: [
          'Deadlock requires four simultaneous Coffman conditions: mutual exclusion, hold-and-wait, no preemption, and circular wait.',
          'Imposing a strict global acquisition order across locks eliminates circular wait cleanly at design time.',
        ],
        calloutTitle: 'Breaking Circular Wait',
        calloutLines: [
          'Always acquire lock_A before lock_B in every execution path',
          'Use trylock() with backoff when dynamic lock ordering is unavoidable',
        ],
      },
      29: {
        sectionTitle: '4. Lock-Free Queues Overview',
        paragraphs: [
          'Atomic compare-and-swap (CAS) instructions allow non-blocking queue updates without kernel locks, avoiding priority inversion entirely.',
          'Careful memory reclamation prevents ABA hazards during concurrent head and tail pointer advances.',
        ],
        calloutTitle: 'Atomic Hardware Primitive',
        calloutLines: [
          'CAS(addr, expected, desired) executes atomically in CPU cache coherence hardware',
          'Wait-free vs. lock-free progress guarantees under scheduler preemption',
        ],
      },
    },
  },
}

function parseMetaNumber(metaText, pattern, fallback) {
  const match = String(metaText || '').match(pattern)
  return match ? Number(match[1]) : fallback
}

export function getWorkspaceDocument(resourceId, modeOverride = null) {
  const resource = getMockResourceById(resourceId)
  if (!resource) {
    return null
  }

  const effectiveMode = modeOverride || resource.accessMode
  const isDigital =
    effectiveMode === 'digital-view' ||
    effectiveMode === 'digital-download' ||
    resource.format === 'digital'

  if (!isDigital) {
    return {
      unavailable: true,
      resource,
    }
  }

  const blueprint = DOCUMENT_BLUEPRINTS[resource.id]
  if (blueprint) {
    return {
      unavailable: false,
      resource,
      accessMode: effectiveMode,
      isDownloadable: effectiveMode === 'digital-download',
      courseCode: resource.courseCode,
      title: resource.fullTitle || resource.title,
      ownerName: resource.owner.name,
      ownerRating: resource.owner.rating.toFixed(1),
      ...blueprint,
    }
  }

  const totalPages = parseMetaNumber(resource.detailMeta, /(\d+)\s+pages/i, 24)
  const fileSizeMatch = String(resource.detailMeta || '').match(/([\d.]+\s*MB)/i)
  const fileSize = fileSizeMatch ? fileSizeMatch[1] : '3.6 MB'

  return {
    unavailable: false,
    resource,
    accessMode: effectiveMode,
    isDownloadable: effectiveMode === 'digital-download',
    fileName: `${resource.courseCode.replace(/\s+/g, '')}_Study_Guide.pdf`,
    courseCode: resource.courseCode,
    title:
      resource.format === 'digital'
        ? resource.fullTitle
        : `${resource.courseCode} Study Notes & Practice Guide`,
    totalPages,
    fileSize,
    publishedLabel: resource.createdAt || 'Dec 2026',
    ownerName: resource.owner.name,
    ownerRating: resource.owner.rating.toFixed(1),
    defaultPage: 1,
    defaultBookmarks: [1, Math.min(totalPages, 8)],
    suggestedPrompts: [
      {
        label: 'Summarize key concepts',
        prompt: `Summarize the core definitions in ${resource.courseCode}`,
      },
      {
        label: 'Practice check',
        prompt: `Give me 2 review questions from this ${resource.courseCode} PDF`,
      },
    ],
    initialMessages: [
      {
        id: 'gen-msg-1',
        sender: 'tutor',
        sourceLabel: 'Source: p. 1 · §1.1',
        sourcePage: 1,
        text: `Loaded sample workspace for ${resource.courseCode}. Ask a question below or jump to any section in the outline.`,
      },
    ],
    outline: [
      { id: 'g-1', title: '1. Core Foundations & Definitions', page: 1 },
      { id: 'g-2', title: '2. Worked Examples & Methods', page: Math.min(totalPages, 8) },
      { id: 'g-3', title: '3. Exam Review Summary', page: Math.min(totalPages, 16) },
    ],
    pagesByNumber: {
      1: {
        sectionTitle: `1. ${resource.courseCode} Foundations & Definitions`,
        paragraphs: [
          resource.description,
          'This sample document view lets you navigate pages, adjust text zoom, bookmark study sections for this session, and test keyword search across pages.',
        ],
        calloutTitle: 'Study Workspace Notes',
        calloutLines: [
          `Course: ${resource.courseCode} · Department: ${resource.department}`,
          `Access Mode: ${effectiveMode === 'digital-download' ? 'Downloadable PDF' : 'View-Only PDF'}`,
        ],
      },
    },
  }
}

export function getPageContent(doc, pageNumber) {
  if (!doc) return null
  if (doc.pagesByNumber?.[pageNumber]) {
    return doc.pagesByNumber[pageNumber]
  }

  // Find closest preceding outline section so every page renders meaningful context
  const outline = doc.outline || []
  let activeSection = outline[0] || { title: `${doc.courseCode} Study Section`, page: 1 }
  for (const item of outline) {
    if (item.page <= pageNumber) {
      activeSection = item
    }
  }

  return {
    sectionTitle: activeSection.title,
    paragraphs: [
      `Continuation of "${activeSection.title}" (Page ${pageNumber} of ${doc.totalPages}) in ${doc.title}.`,
      'Detailed diagrams and worked examples for this sub-section appear in the full PDF asset once backend file storage is connected.',
    ],
    calloutTitle: 'Section Reference',
    calloutLines: [
      `Active section start: Page ${activeSection.page}`,
      `Course: ${doc.courseCode} · Shared by ${doc.ownerName}`,
    ],
  }
}

export function countMatchesAcrossDocument(doc, query) {
  const trimmed = (query || '').trim().toLowerCase()
  if (!doc || !trimmed) {
    return { totalMatches: 0, currentPageMatches: 0 }
  }

  let totalMatches = 0
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(escaped, 'gi')

  for (let p = 1; p <= doc.totalPages; p += 1) {
    // Only scan unique authored pages + avoid inflating repeated continuation text
    if (p !== 1 && !doc.pagesByNumber?.[p]) continue
    const content = getPageContent(doc, p)
    const haystack = [
      content.sectionTitle,
      ...content.paragraphs,
      content.calloutTitle,
      ...(content.calloutLines || []),
    ].join(' ')
    const hits = haystack.match(regex)
    if (hits) totalMatches += hits.length
  }

  return { totalMatches }
}

export function generatePdfDemoAnswer(doc, currentPage, question) {
  const q = (question || '').toLowerCase()
  const activeOutline =
    [...(doc.outline || [])].reverse().find((s) => s.page <= currentPage) ||
    doc.outline?.[0]
  const sectionLabel = activeOutline ? `§${activeOutline.title.split(' ')[0]}` : `p. ${currentPage}`

  if (doc.courseCode === 'CHEM 212') {
    if (q.includes('protic') || q.includes('f-') || q.includes('i-')) {
      return {
        sourceLabel: 'Source: p. 4 · §1.2',
        sourcePage: 4,
        text: '[Demo preview] In polar protic solvents (H2O, MeOH), small F⁻ ions are tightly caged by hydrogen bonds, whereas larger I⁻ is less solvated and attacks faster (I⁻ > Br⁻ > Cl⁻ > F⁻).',
      }
    }
    if (q.includes('practice') || q.includes('question')) {
      return {
        sourceLabel: 'Source: p. 22 · §4',
        sourcePage: 22,
        text: '[Demo preview] Practice Q1: Predict product & stereochemistry of (R)-2-bromobutane + NaCN in DMSO. Q2: Why does t-BuOK favor the Hofmann alkene?',
      }
    }
  }

  return {
    sourceLabel: `Source: p. ${currentPage} · ${sectionLabel}`,
    sourcePage: currentPage,
    text: `[Demo preview — offline mode] Referenced "${activeOutline?.title || doc.title}" on page ${currentPage}. Connect local Ollama or backend document indexing for live full-PDF answers.`,
  }
}
