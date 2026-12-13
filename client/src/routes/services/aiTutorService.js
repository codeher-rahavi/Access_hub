export const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024

export function getInitialDocumentLibrary() {
  return [
    {
      id: 'doc-os-concurrency',
      fileName: 'OS_Concurrency_Notes.pdf',
      courseCode: 'CS 410',
      sizeLabel: '6.8 MB',
      pages: 42,
      status: 'indexed',
      progress: 100,
      errorMessage: '',
      linkedResourceId: 'operating-systems-locks',
      topics: ['mutex', 'semaphore', 'binary semaphore', 'lock', 'deadlock', 'spinlock', 'priority inversion', 'chapter 3'],
    },
    {
      id: 'doc-chem-mechanisms',
      fileName: 'CHEM212_Mechanisms.pdf',
      courseCode: 'CHEM 212',
      sizeLabel: '4.2 MB',
      pages: 28,
      status: 'processing',
      progress: 64,
      errorMessage: '',
      linkedResourceId: 'organic-chemistry-mechanisms',
      topics: ['sn1', 'sn2', 'e1', 'e2', 'protic', 'aprotic', 'dmso', 'halide', 'carbocation'],
    },
    {
      id: 'doc-scanned-raw',
      fileName: 'Scanned_Notes_Raw.pdf',
      courseCode: 'GEN 101',
      sizeLabel: '3.1 MB',
      pages: 18,
      status: 'failed',
      progress: 0,
      errorMessage: 'Upload failed · No OCR text',
      linkedResourceId: null,
      topics: ['theorem', 'matrix', 'vector'],
    },
  ]
}

export function getInitialTutorSessions() {
  return [
    {
      id: 'session-mutex-semaphores',
      title: 'Mutex vs. Semaphores',
      courseCode: 'CS 410',
      dateLabel: 'Today',
      followUps: [
        {
          label: 'Show deadlock example (p. 18)',
          prompt: 'Show the deadlock example from page 18 of OS_Concurrency_Notes.pdf',
        },
        {
          label: 'Quiz me on Chapter 3',
          prompt: 'Quiz me with 3 practice questions from Chapter 3',
        },
      ],
      messages: [
        {
          id: 'msg-1',
          sender: 'user',
          text: 'How does a binary semaphore differ from a mutex in my uploaded OS concurrency notes?',
          timestamp: '11:02 AM',
        },
        {
          id: 'msg-2',
          sender: 'tutor',
          mode: 'document',
          isDemo: true,
          sourceDoc: 'OS_Concurrency_Notes.pdf',
          linkedResourceId: 'operating-systems-locks',
          citations: [
            { label: 'p. 14 · Sec 3.2 Mutexes', page: 14 },
            { label: 'p. 16 · Sec 3.4 Semaphores', page: 16 },
          ],
          text: 'According to your notes, a mutex enforces strict ownership: only the thread that locked it can unlock it. A binary semaphore is a signaling mechanism without ownership, allowing one thread to signal another across execution contexts.',
          timestamp: '11:02 AM',
        },
        {
          id: 'msg-3',
          sender: 'user',
          text: 'In general computer architecture, why do spinlocks waste CPU cycles on single-core CPUs?',
          timestamp: '11:04 AM',
        },
        {
          id: 'msg-4',
          sender: 'tutor',
          mode: 'general',
          isDemo: true,
          sourceDoc: null,
          linkedResourceId: null,
          citations: [],
          text: 'On a single-core processor, a spinning thread occupies the only execution core in a busy-wait loop, preventing the lock-holding thread from running and releasing the lock until the scheduler preempts it.',
          timestamp: '11:04 AM',
        },
      ],
    },
    {
      id: 'session-sn2-mechanisms',
      title: 'SN2 Reaction Mechanisms',
      courseCode: 'CHEM 212',
      dateLabel: 'Yesterday',
      followUps: [
        {
          label: 'Compare polar protic vs. DMSO',
          prompt: 'Why does DMSO flip halide nucleophilicity compared to water?',
        },
        {
          label: 'Practice SN1 vs SN2',
          prompt: 'Give me 2 SN1 vs SN2 practice questions from CHEM 212',
        },
      ],
      messages: [
        {
          id: 'msg-chem-1',
          sender: 'user',
          text: 'Why does DMSO accelerate SN2 reactions for small halide nucleophiles?',
          timestamp: 'Yesterday',
        },
        {
          id: 'msg-chem-2',
          sender: 'tutor',
          mode: 'document',
          isDemo: true,
          sourceDoc: 'CHEM212_Mechanisms.pdf',
          linkedResourceId: 'organic-chemistry-mechanisms',
          citations: [{ label: 'p. 4 · Sec 1.2 Solvents', page: 4 }],
          text: 'DMSO is a polar aprotic solvent: it lacks O-H or N-H protons, so it cannot form hydrogen-bonding cages around small anions like F⁻. Unencumbered F⁻ remains highly nucleophilic.',
          timestamp: 'Yesterday',
        },
      ],
    },
    {
      id: 'session-eigenvalues',
      title: 'Eigenvalue Diagonalization',
      courseCode: 'MATH 240',
      dateLabel: 'Dec 4',
      followUps: [
        {
          label: 'Summarize spectral theorem',
          prompt: 'Summarize the key conditions for diagonalizability in linear algebra',
        },
      ],
      messages: [
        {
          id: 'msg-math-1',
          sender: 'user',
          text: 'When is an n×n matrix diagonalizable over the real numbers?',
          timestamp: 'Dec 4',
        },
        {
          id: 'msg-math-2',
          sender: 'tutor',
          mode: 'general',
          isDemo: true,
          sourceDoc: null,
          linkedResourceId: null,
          citations: [],
          text: 'An n×n matrix is diagonalizable if and only if it has n linearly independent eigenvectors—equivalently, the sum of the geometric multiplicities of its eigenvalues equals n.',
          timestamp: 'Dec 4',
        },
      ],
    },
  ]
}

export function validateLibraryPdfFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select a PDF file.' }
  }
  const lowerName = (file.name || '').toLowerCase()
  const isPdfType = file.type === 'application/pdf' || lowerName.endsWith('.pdf')
  if (!isPdfType) {
    return { valid: false, error: `"${file.name}" is not a PDF file. Only .pdf files are supported.` }
  }
  if (file.size > MAX_PDF_SIZE_BYTES) {
    return { valid: false, error: `"${file.name}" exceeds the 25 MB limit.` }
  }
  return { valid: true, error: '' }
}

export function formatFileSizeMb(bytes) {
  const mb = Math.max(0.1, bytes / (1024 * 1024))
  return `${mb.toFixed(1)} MB`
}

export function generateDemoTutorReply(question, documents, forceGeneral = false) {
  const q = (question || '').trim().toLowerCase()
  const indexedDocs = documents.filter((doc) => doc.status === 'indexed')

  if (!forceGeneral && (q.includes('paxos') || q.includes('raft') || q.includes('byzantine'))) {
    return {
      mode: 'nomatch',
      isDemo: true,
      sourceDoc: null,
      citations: [],
      text: 'None of your active documents cover that distributed consensus topic. Upload a distributed systems PDF or switch to General Academic Topic.',
    }
  }

  if (!forceGeneral) {
    if (
      indexedDocs.some((d) => d.id === 'doc-os-concurrency') &&
      (q.includes('deadlock') ||
        q.includes('mutex') ||
        q.includes('semaphore') ||
        q.includes('chapter 3') ||
        q.includes('priority') ||
        q.includes('os_concurrency'))
    ) {
      if (q.includes('deadlock')) {
        return {
          mode: 'document',
          isDemo: true,
          sourceDoc: 'OS_Concurrency_Notes.pdf',
          linkedResourceId: 'operating-systems-locks',
          citations: [{ label: 'p. 18 · Sec 3.5 Deadlocks', page: 18 }],
          text: '[Demo preview] In Section 3.5 (p. 18), circular deadlock occurs when Thread A holds Lock 1 waiting for Lock 2 while Thread B holds Lock 2 waiting for Lock 1. Breaking circular wait via a strict lock acquisition order prevents the deadlock.',
        }
      }
      if (q.includes('quiz') || q.includes('practice') || q.includes('chapter 3')) {
        return {
          mode: 'document',
          isDemo: true,
          sourceDoc: 'OS_Concurrency_Notes.pdf',
          linkedResourceId: 'operating-systems-locks',
          citations: [
            { label: 'p. 14 · Sec 3.2 Mutexes', page: 14 },
            { label: 'p. 18 · Sec 3.5 Deadlocks', page: 18 },
          ],
          text: '[Demo preview] Practice check from Chapter 3: (1) Why must the same thread release a mutex? (2) When is a counting semaphore preferred over a condition variable? (3) Which Coffman condition is violated by imposing lock ordering?',
        }
      }
      return {
        mode: 'document',
        isDemo: true,
        sourceDoc: 'OS_Concurrency_Notes.pdf',
        linkedResourceId: 'operating-systems-locks',
        citations: [{ label: 'p. 15 · Sec 3.3 Priority & Locks', page: 15 }],
        text: '[Demo preview] Your concurrency notes describe mutex ownership, priority inheritance mitigation for priority inversion, and semaphore signaling across threads.',
      }
    }

    const topicMatchedDoc = indexedDocs.find((doc) =>
      doc.topics?.some((topic) => q.includes(topic)),
    )
    if (topicMatchedDoc) {
      return {
        mode: 'document',
        isDemo: true,
        sourceDoc: topicMatchedDoc.fileName,
        linkedResourceId: topicMatchedDoc.linkedResourceId || null,
        citations: [{ label: 'p. 4 · Key Section', page: 4 }],
        text: `[Demo preview] Matched local study summary from ${topicMatchedDoc.fileName}: review the worked examples and comparison summary table on page 4 for this topic.`,
      }
    }

    if (
      indexedDocs.length > 0 &&
      (q.includes('uploaded pdf') || q.includes('theorem') || q.includes('summarize'))
    ) {
      const primaryDoc = indexedDocs[0]
      return {
        mode: 'document',
        isDemo: true,
        sourceDoc: primaryDoc.fileName,
        linkedResourceId: primaryDoc.linkedResourceId || null,
        citations: [{ label: 'p. 1 · Overview', page: 1 }],
        text: `[Demo preview] Summary stub for ${primaryDoc.fileName}: this document outlines core definitions, worked examples, and exam review checkpoints across ${primaryDoc.pages} pages. Connect local Ollama for live full-text synthesis.`,
      }
    }
  }

  return {
    mode: 'general',
    isDemo: true,
    sourceDoc: null,
    linkedResourceId: null,
    citations: [],
    text: `[Demo preview — General Academic Knowledge] This is a deterministic local sample response because no live Ollama/AI backend is connected yet. In general coursework, break "${question.trim()}" into core definitions, boundary conditions, and one concrete worked example.`,
  }
}
