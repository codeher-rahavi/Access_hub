import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import {
  formatFileSizeMb,
  generateDemoTutorReply,
  getInitialDocumentLibrary,
  getInitialTutorSessions,
  validateLibraryPdfFile,
} from '../../routes/services/aiTutorService'

const WORKSPACE_STATES = [
  { id: 'active', label: 'Active Q&A' },
  { id: 'empty', label: 'Empty' },
  { id: 'loading', label: 'Loading' },
  { id: 'nomatch', label: 'No Match' },
]

export default function AiTutor() {
  const [sessions, setSessions] = useState(() => getInitialTutorSessions())
  const [activeSessionId, setActiveSessionId] = useState(
    () => getInitialTutorSessions()[0]?.id || null,
  )
  const [documents, setDocuments] = useState(() => getInitialDocumentLibrary())
  const [workspaceState, setWorkspaceState] = useState('active')
  const [historyOpen, setHistoryOpen] = useState(true)
  const [questionInput, setQuestionInput] = useState('')
  const [pendingQuestion, setPendingQuestion] = useState(
    'Explain priority inversion in OS_Concurrency_Notes.pdf.',
  )
  const [noMatchQuestion, setNoMatchQuestion] = useState(
    'What does OS_Concurrency_Notes.pdf say about distributed Paxos consensus?',
  )
  const [uploadError, setUploadError] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const [toast, setToast] = useState({
    open: false,
    message: '',
    tone: 'inverse',
    icon: 'info',
  })

  const inputRef = useRef(null)
  const replyTimerRef = useRef(null)

  useEffect(() => {
    document.title = 'AccessHub — AI Tutor & PDF Q&A'
    return () => {
      if (replyTimerRef.current) {
        clearTimeout(replyTimerRef.current)
      }
    }
  }, [])

  const activeSession =
    sessions.find((session) => session.id === activeSessionId) || null

  const showToast = (message, tone = 'inverse', icon = 'info') => {
    setToast({ open: true, message, tone, icon })
  }

  const dismissToast = () => {
    setToast((prev) => ({ ...prev, open: false }))
  }

  const clearPendingTimer = () => {
    if (replyTimerRef.current) {
      clearTimeout(replyTimerRef.current)
      replyTimerRef.current = null
    }
  }

  const handleSelectStatePreview = (nextState) => {
    clearPendingTimer()
    setWorkspaceState(nextState)
    if (nextState === 'active' && !activeSession && sessions.length > 0) {
      setActiveSessionId(sessions[0].id)
    }
  }

  const handleNewConversation = () => {
    clearPendingTimer()
    setActiveSessionId(null)
    setWorkspaceState('empty')
    setQuestionInput('')
    inputRef.current?.focus()
  }

  const handleSelectSession = (sessionId) => {
    clearPendingTimer()
    setActiveSessionId(sessionId)
    const target = sessions.find((item) => item.id === sessionId)
    setWorkspaceState(target && target.messages.length > 0 ? 'active' : 'empty')
  }

  const handleFillPrompt = (promptText) => {
    setQuestionInput(promptText)
    inputRef.current?.focus()
  }

  const submitQuestion = (rawText, forceGeneral = false) => {
    const trimmed = rawText.trim()
    if (!trimmed) {
      showToast('Enter a question for the AI Tutor first.', 'warning', 'error')
      inputRef.current?.focus()
      return
    }

    clearPendingTimer()
    setPendingQuestion(trimmed)
    setQuestionInput('')
    setWorkspaceState('loading')

    replyTimerRef.current = setTimeout(() => {
      const reply = generateDemoTutorReply(trimmed, documents, forceGeneral)
      if (reply.mode === 'nomatch') {
        setNoMatchQuestion(trimmed)
        setWorkspaceState('nomatch')
        return
      }

      const timestamp = new Date().toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })
      const userMsg = {
        id: `user-${Date.now()}`,
        sender: 'user',
        text: trimmed,
        timestamp,
      }
      const tutorMsg = {
        id: `tutor-${Date.now() + 1}`,
        sender: 'tutor',
        mode: reply.mode,
        isDemo: true,
        sourceDoc: reply.sourceDoc,
        linkedResourceId: reply.linkedResourceId || null,
        citations: reply.citations || [],
        text: reply.text,
        timestamp,
      }

      if (activeSessionId) {
        setSessions((prev) =>
          prev.map((session) =>
            session.id === activeSessionId
              ? { ...session, messages: [...session.messages, userMsg, tutorMsg] }
              : session,
          ),
        )
      } else {
        const newSessionId = `session-${Date.now()}`
        const shortTitle =
          trimmed.length > 32 ? `${trimmed.slice(0, 32).trim()}...` : trimmed
        const createdSession = {
          id: newSessionId,
          title: shortTitle,
          courseCode: reply.sourceDoc ? 'PDF Q&A' : 'General',
          dateLabel: 'Just now',
          followUps: [
            {
              label: 'Summarize key takeaway',
              prompt: `Give a 2-sentence takeaway on: ${shortTitle}`,
            },
          ],
          messages: [userMsg, tutorMsg],
        }
        setSessions((prev) => [createdSession, ...prev])
        setActiveSessionId(newSessionId)
      }

      setWorkspaceState('active')
    }, 550)
  }

  const handleFormSubmit = (event) => {
    event.preventDefault()
    submitQuestion(questionInput, false)
  }

  const handleFileImport = (fileList) => {
    const file = fileList?.[0]
    if (!file) return

    const validation = validateLibraryPdfFile(file)
    if (!validation.valid) {
      setUploadError(validation.error)
      return
    }

    setUploadError('')
    const newDoc = {
      id: `doc-${Date.now()}`,
      fileName: file.name,
      courseCode: 'LOCAL',
      sizeLabel: formatFileSizeMb(file.size),
      pages: 12,
      status: 'indexed',
      progress: 100,
      errorMessage: '',
      linkedResourceId: null,
      topics: [file.name.replace(/\.pdf$/i, '').toLowerCase()],
    }
    setDocuments((prev) => [newDoc, ...prev])
    showToast(
      `Added ${file.name} to local session library (demo indexing).`,
      'success',
      'upload_file',
    )
  }

  const handleRemoveDocument = (docId) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== docId))
    showToast('Removed document from session library.', 'inverse', 'delete')
  }

  const handleRetryDocument = (docId) => {
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.id === docId
          ? { ...doc, status: 'indexed', progress: 100, errorMessage: '' }
          : doc,
      ),
    )
    showToast('Local demo indexing completed for retried file.', 'success', 'check_circle')
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Workspace Sub-bar: Sidebar Toggle, Local Demo Model Badge & State Preview */}
      <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setHistoryOpen((prev) => !prev)}
            aria-expanded={historyOpen}
            aria-label="Toggle conversation history"
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              dock_to_right
            </span>
            <span>History</span>
          </button>

          <span
            className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
            title="Offline demo mode: responses are local previews until campus Ollama is connected."
          >
            <span
              className="material-symbols-outlined text-label-md text-light-primary dark:text-dark-primary"
              aria-hidden="true"
            >
              memory
            </span>
            Local Demo · Ollama Offline
          </span>
        </div>

        {/* Interactive State Switcher */}
        <div
          className="flex flex-wrap items-center gap-gutter-xs"
          role="group"
          aria-label="Workspace state preview"
        >
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-gutter-xs">
            State:
          </span>
          {WORKSPACE_STATES.map((stateOption) => {
            const isCurrent = workspaceState === stateOption.id
            return (
              <button
                key={stateOption.id}
                type="button"
                onClick={() => handleSelectStatePreview(stateOption.id)}
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                  isCurrent
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {stateOption.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Main 3-Column Learning Workspace */}
      <div
        className={`grid grid-cols-1 gap-gutter-md items-stretch ${
          historyOpen
            ? 'lg:grid-cols-[240px_1fr_300px]'
            : 'lg:grid-cols-[1fr_300px]'
        }`}
      >
        {/* Left Collapsible Sidebar: Conversation History */}
        {historyOpen ? (
          <aside
            aria-label="Conversation history"
            className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-md">
              <Button
                variant="primary"
                icon="add"
                fullWidth
                onClick={handleNewConversation}
              >
                New Conversation
              </Button>

              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs">
                  Recent Sessions
                </h2>
                {sessions.map((session) => {
                  const isActive =
                    activeSession?.id === session.id && workspaceState !== 'empty'
                  return (
                    <button
                      key={session.id}
                      type="button"
                      onClick={() => handleSelectSession(session.id)}
                      className={`w-full text-left px-gutter-sm py-gutter-sm rounded flex flex-col gap-gutter-xs transition-colors duration-state-change ease-state-change ${
                        isActive
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-primary dark:border-dark-primary'
                          : 'hover:bg-light-surface-container-lowest dark:hover:bg-dark-surface-container-lowest border border-transparent'
                      }`}
                    >
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {session.title}
                      </span>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {session.courseCode} · {session.dateLabel}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Demo preview: replies use local deterministic examples until campus Ollama is connected.
              </p>
            </div>
          </aside>
        ) : null}

        {/* Center: AI Tutor Conversation Area */}
        <section
          aria-label="AI Tutor conversation"
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg flex flex-col justify-between min-h-[460px] lg:min-h-[600px]"
        >
          {/* Active Conversation View */}
          {workspaceState === 'active' && activeSession ? (
            <div className="flex-1 p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md overflow-y-auto">
              {activeSession.messages.map((msg) =>
                msg.sender === 'user' ? (
                  <div
                    key={msg.id}
                    className="flex flex-col items-end gap-gutter-xs self-end max-w-xl"
                  >
                    <div className="p-gutter-md rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary">
                      <p className="font-body text-body-md text-pretty">{msg.text}</p>
                    </div>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      You · {msg.timestamp}
                    </span>
                  </div>
                ) : (
                  <div
                    key={msg.id}
                    className="flex flex-col items-start gap-gutter-xs max-w-2xl"
                  >
                    <div className="p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                        {msg.mode === 'document' ? (
                          <StatusChip tone="success" icon="description">
                            Document-Based Answer (Demo)
                          </StatusChip>
                        ) : (
                          <StatusChip tone="neutral" icon="auto_awesome">
                            General Academic Knowledge (Demo)
                          </StatusChip>
                        )}

                        {msg.sourceDoc ? (
                          msg.linkedResourceId ? (
                            <Link
                              to={`/resources/${msg.linkedResourceId}/read`}
                              className="font-mono text-mono-sm text-light-primary dark:text-dark-primary hover:underline break-all"
                            >
                              {msg.sourceDoc}
                            </Link>
                          ) : (
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                              {msg.sourceDoc}
                            </span>
                          )
                        ) : (
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Not from uploaded PDFs
                          </span>
                        )}
                      </div>

                      <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                        {msg.text}
                      </p>

                      {msg.citations?.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Sources:
                          </span>
                          {msg.citations.map((citation) =>
                            msg.linkedResourceId ? (
                              <Link
                                key={citation.label}
                                to={`/resources/${msg.linkedResourceId}/read`}
                                className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums"
                              >
                                {citation.label}
                              </Link>
                            ) : (
                              <span
                                key={citation.label}
                                className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums"
                              >
                                {citation.label}
                              </span>
                            ),
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                ),
              )}

              {/* Follow-up Suggestion Chips */}
              {activeSession.followUps?.length > 0 ? (
                <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
                  <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-gutter-xs">
                    Follow-up:
                  </span>
                  {activeSession.followUps.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => handleFillPrompt(chip.prompt)}
                      className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {/* Empty Workspace State */}
          {workspaceState === 'empty' ? (
            <div className="flex-1 p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  auto_awesome
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs max-w-md">
                <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Ask your AI Study Tutor
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  Add a PDF in the Document Library to test grounded sample answers with page citations, or try a general academic prompt below.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm max-w-lg w-full pt-gutter-sm">
                <button
                  type="button"
                  onClick={() =>
                    handleFillPrompt('Summarize the key theorems in my uploaded PDF')
                  }
                  className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary text-left font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Summarize key theorems from PDF
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleFillPrompt('Explain Big-O space complexity with an example')
                  }
                  className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary text-left font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                >
                  Explain Big-O space complexity
                </button>
              </div>
            </div>
          ) : null}

          {/* Loading Response State */}
          {workspaceState === 'loading' ? (
            <div className="flex-1 p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col items-end gap-gutter-xs self-end max-w-xl">
                <div className="p-gutter-md rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary">
                  <p className="font-body text-body-md">{pendingQuestion}</p>
                </div>
              </div>
              <div className="p-gutter-md rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant max-w-xl flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  hourglass_top
                </span>
                <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Searching local demo document index and preparing preview response...
                </span>
              </div>
            </div>
          ) : null}

          {/* No Relevant Information Found State */}
          {workspaceState === 'nomatch' ? (
            <div className="flex-1 p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-col items-end gap-gutter-xs self-end max-w-xl">
                <div className="p-gutter-md rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary">
                  <p className="font-body text-body-md">{noMatchQuestion}</p>
                </div>
              </div>

              <AlertBanner
                tone="warning"
                icon="search_off"
                title="No relevant information found in uploaded PDFs"
                message="None of your active documents cover this topic. You can add another PDF or request a general academic demo response instead."
                className="max-w-2xl"
              >
                <div className="pt-gutter-xs">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => submitQuestion(noMatchQuestion, true)}
                  >
                    Ask as General Academic Topic
                  </Button>
                </div>
              </AlertBanner>
            </div>
          ) : null}

          {/* Chat Input Bar */}
          <form
            onSubmit={handleFormSubmit}
            className="p-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-sm"
          >
            <input
              ref={inputRef}
              type="text"
              value={questionInput}
              onChange={(event) => setQuestionInput(event.target.value)}
              aria-label="Ask AI Tutor a question"
              placeholder="Ask about your uploaded PDFs or any academic topic..."
              className="flex-1 px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
            <Button variant="primary" type="submit" icon="send">
              Ask
            </Button>
          </form>
        </section>

        {/* Right: Document Library Panel */}
        <aside
          aria-label="Document library"
          className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Document Library
            </h2>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {documents.length} {documents.length === 1 ? 'PDF' : 'PDFs'}
            </span>
          </div>

          {/* Drag-and-Drop Upload Zone */}
          <div
            onDragOver={(event) => {
              event.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setIsDragging(false)
              handleFileImport(event.dataTransfer?.files)
            }}
            className={`p-gutter-md rounded-md border border-dashed flex flex-col items-center text-center gap-gutter-sm transition-colors duration-state-change ease-state-change ${
              isDragging
                ? 'border-light-primary dark:border-dark-primary bg-light-primary-container/10 dark:bg-dark-primary-container/20'
                : 'border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
            }`}
          >
            <span
              className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary"
              aria-hidden="true"
            >
              upload_file
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Drop PDF study notes here
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Max 25 MB per PDF
              </span>
            </div>
            <label className="cursor-pointer px-gutter-md py-gutter-xs rounded bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline font-label text-label-md">
              <span>Browse Files</span>
              <input
                type="file"
                accept=".pdf,application/pdf"
                className="sr-only"
                onChange={(event) => {
                  handleFileImport(event.target.files)
                  event.target.value = ''
                }}
              />
            </label>
          </div>

          {uploadError ? (
            <AlertBanner
              tone="error"
              message={uploadError}
              onDismiss={() => setUploadError('')}
            />
          ) : null}

          {/* Uploaded Document List (Ready, Processing, Failed states) */}
          <div className="flex flex-col gap-gutter-sm">
            {documents.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-center py-gutter-md">
                No PDFs in this session yet. Add a PDF above to test grounded Q&amp;A.
              </p>
            ) : null}

            {documents.map((doc) => {
              if (doc.status === 'failed') {
                return (
                  <div
                    key={doc.id}
                    className="p-gutter-sm rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs"
                  >
                    <div className="flex items-start justify-between gap-gutter-xs">
                      <span className="font-label text-label-md truncate">
                        {doc.fileName}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDocument(doc.id)}
                        aria-label={`Remove failed upload ${doc.fileName}`}
                        className="hover:opacity-80"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="font-mono text-mono-sm">
                        {doc.errorMessage || 'Upload failed'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRetryDocument(doc.id)}
                        className="font-label text-label-sm underline"
                      >
                        Retry
                      </button>
                    </div>
                  </div>
                )
              }

              return (
                <div
                  key={doc.id}
                  className="p-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-start justify-between gap-gutter-xs">
                    {doc.linkedResourceId ? (
                      <Link
                        to={`/resources/${doc.linkedResourceId}/read`}
                        className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline truncate"
                      >
                        {doc.fileName}
                      </Link>
                    ) : (
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {doc.fileName}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handleRemoveDocument(doc.id)}
                      aria-label={`Remove ${doc.fileName}`}
                      className="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        close
                      </span>
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {doc.status === 'processing'
                        ? doc.sizeLabel
                        : `${doc.sizeLabel} · ${doc.pages} pages`}
                    </span>
                    {doc.status === 'processing' ? (
                      <span className="font-mono text-mono-sm text-warning dark:text-warning-container tabular-nums">
                        Processing {doc.progress}%
                      </span>
                    ) : (
                      <span className="font-mono text-mono-sm text-success dark:text-success-container">
                        Indexed ✓
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </aside>
      </div>

      <Toast
        open={toast.open}
        message={toast.message}
        tone={toast.tone}
        icon={toast.icon}
        onClose={dismissToast}
      />
    </div>
  )
}
