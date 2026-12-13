import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import {
  countMatchesAcrossDocument,
  generatePdfDemoAnswer,
  getPageContent,
  getWorkspaceDocument,
} from '../../routes/services/pdfWorkspaceService'

const VIEWER_STATES = [
  { id: 'reading', label: 'Reading' },
  { id: 'loading', label: 'Loading' },
  { id: 'unavailable', label: 'Unavailable' },
  { id: 'error', label: 'Render Error' },
]

function renderHighlightedText(text, query) {
  const trimmed = (query || '').trim()
  if (!trimmed || !text) return text

  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const regex = new RegExp(`(${escaped})`, 'gi')
  const parts = String(text).split(regex)

  return parts.map((part, index) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark
        key={`${part}-${index}`}
        className="px-gutter-xs rounded-sm bg-warning-container text-on-warning-container"
      >
        {part}
      </mark>
    ) : (
      <Fragment key={`${part}-${index}`}>{part}</Fragment>
    ),
  )
}

function PdfWorkspaceContent({ resourceId, doc }) {
  const initialUnavailable = !doc || doc.unavailable
  const [viewerState, setViewerState] = useState(
    initialUnavailable ? 'unavailable' : 'reading',
  )
  const [mobilePanel, setMobilePanel] = useState('pdf')
  const [currentPage, setCurrentPage] = useState(doc?.defaultPage || 1)
  const [zoom, setZoom] = useState(100)
  const [fitWidth, setFitWidth] = useState(false)
  const [savedBookmarks, setSavedBookmarks] = useState(
    () => doc?.defaultBookmarks || [],
  )
  const [searchQuery, setSearchQuery] = useState(
    doc?.courseCode === 'CHEM 212' ? 'protic' : '',
  )
  const [downloadNoticeOpen, setDownloadNoticeOpen] = useState(false)
  const [aiMessages, setAiMessages] = useState(() => doc?.initialMessages || [])
  const [aiQuestion, setAiQuestion] = useState('')
  const [toast, setToast] = useState({
    open: false,
    message: '',
    tone: 'inverse',
    icon: 'info',
  })

  const aiInputRef = useRef(null)

  useEffect(() => {
    document.title = doc && !doc.unavailable
      ? `AccessHub — ${doc.title}`
      : 'AccessHub — PDF Workspace'
  }, [doc])

  const pageContent = useMemo(
    () => (doc && !doc.unavailable ? getPageContent(doc, currentPage) : null),
    [doc, currentPage],
  )

  const matchStats = useMemo(
    () =>
      doc && !doc.unavailable
        ? countMatchesAcrossDocument(doc, searchQuery)
        : { totalMatches: 0 },
    [doc, searchQuery],
  )

  const activeOutlineId = useMemo(() => {
    if (!doc?.outline?.length) return null
    let matched = doc.outline[0].id
    for (const item of doc.outline) {
      if (item.page <= currentPage) {
        matched = item.id
      }
    }
    return matched
  }, [doc, currentPage])

  if (!doc) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <Link
          to="/discover"
          className="inline-flex self-start items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Catalog</span>
        </Link>

        <EmptyState
          icon="search_off"
          title="Document not found"
          description="The requested resource could not be found in the campus catalog."
          action={
            <Link
              to="/discover"
              className="px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
            >
              Return to Catalog
            </Link>
          }
        />
      </div>
    )
  }

  const totalPages = doc.totalPages || 1
  const isCurrentBookmarked = savedBookmarks.includes(currentPage)

  const goToPage = (targetPage) => {
    const clamped = Math.max(1, Math.min(totalPages, targetPage))
    setCurrentPage(clamped)
    if (viewerState !== 'reading') {
      setViewerState('reading')
    }
    setMobilePanel('pdf')
  }

  const handleAdjustZoom = (delta) => {
    setFitWidth(false)
    setZoom((prev) => Math.max(70, Math.min(150, prev + delta)))
  }

  const handleFitWidth = () => {
    setZoom(100)
    setFitWidth(true)
  }

  const handleToggleBookmark = () => {
    setSavedBookmarks((prev) => {
      const exists = prev.includes(currentPage)
      const next = exists
        ? prev.filter((p) => p !== currentPage)
        : [...prev, currentPage].sort((a, b) => a - b)
      setToast({
        open: true,
        message: exists
          ? `Removed page ${currentPage} from session bookmarks.`
          : `Bookmarked page ${currentPage} for this session.`,
        tone: 'inverse',
        icon: 'bookmark',
      })
      return next
    })
  }

  const handleDownloadAction = () => {
    if (!doc.isDownloadable) {
      setToast({
        open: true,
        message: 'Downloads are disabled for View-Only resources.',
        tone: 'warning',
        icon: 'lock',
      })
      return
    }
    setDownloadNoticeOpen(true)
  }

  const handlePresetPrompt = (promptText) => {
    setAiQuestion(promptText)
    aiInputRef.current?.focus()
  }

  const handleSubmitAiQuestion = (event) => {
    event.preventDefault()
    const trimmed = aiQuestion.trim()
    if (!trimmed) {
      setToast({
        open: true,
        message: 'Type a question about this document first.',
        tone: 'warning',
        icon: 'error',
      })
      aiInputRef.current?.focus()
      return
    }

    const reply = generatePdfDemoAnswer(doc, currentPage, trimmed)
    setAiMessages((prev) => [
      ...prev,
      {
        id: `pdf-u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
      },
      {
        id: `pdf-a-${Date.now() + 1}`,
        sender: 'tutor',
        sourceLabel: reply.sourceLabel,
        sourcePage: reply.sourcePage,
        text: reply.text,
      },
    ])
    setAiQuestion('')
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Document Header & State Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <Link
              to={`/resources/${resourceId}`}
              className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
              <span>Resource Detail</span>
            </Link>
            <span className="text-light-outline-variant dark:text-dark-outline-variant">
              ·
            </span>
            {doc.unavailable ? (
              <StatusChip tone="warning" icon="lock">
                Physical Resource
              </StatusChip>
            ) : doc.isDownloadable ? (
              <StatusChip tone="success">Downloadable PDF</StatusChip>
            ) : (
              <StatusChip tone="neutral" icon="visibility">
                View-Only PDF
              </StatusChip>
            )}
          </div>

          <h1 className="font-headline text-headline-md sm:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {doc.unavailable ? doc.resource.fullTitle : doc.title}
          </h1>

          {!doc.unavailable ? (
            <div className="flex flex-wrap items-center gap-gutter-sm font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              <span>{doc.courseCode}</span>
              <span>·</span>
              <span>{doc.totalPages} pages</span>
              <span>·</span>
              <span>{doc.fileSize}</span>
              <span>·</span>
              <span>
                Shared by {doc.ownerName} ({doc.ownerRating} ★)
              </span>
            </div>
          ) : null}
        </div>

        {/* Viewer State Switcher & Download Action */}
        <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
          <div
            className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
            role="group"
            aria-label="Viewer state preview"
          >
            <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              State:
            </span>
            {VIEWER_STATES.map((stateOption) => {
              const isCurrent = viewerState === stateOption.id
              return (
                <button
                  key={stateOption.id}
                  type="button"
                  onClick={() => setViewerState(stateOption.id)}
                  className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                    isCurrent
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {stateOption.label}
                </button>
              )
            })}
          </div>

          {!doc.unavailable ? (
            <Button
              variant={doc.isDownloadable ? 'primary' : 'secondary'}
              size="sm"
              icon={doc.isDownloadable ? 'download' : 'lock'}
              disabled={!doc.isDownloadable}
              onClick={handleDownloadAction}
            >
              {doc.isDownloadable ? 'Download PDF' : 'View-Only'}
            </Button>
          ) : null}
        </div>
      </div>

      {/* Honest File Download Status Banner */}
      {downloadNoticeOpen ? (
        <AlertBanner
          tone="info"
          icon="cloud_off"
          title="Backend storage required for raw PDF export"
          message={`"${doc.fileName}" (${doc.fileSize}) is currently shown as a local structured preview; direct file downloads activate when backend storage is connected.`}
          onDismiss={() => setDownloadNoticeOpen(false)}
        />
      ) : null}

      {/* Mobile Panel Switcher Tabs (< lg) */}
      <div
        role="tablist"
        aria-label="Workspace panels"
        className="lg:hidden grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
      >
        {[
          { id: 'pdf', label: 'PDF Reader' },
          { id: 'ai', label: 'AI Tutor' },
          { id: 'info', label: 'Outline & Info' },
        ].map((tab) => {
          const active = mobilePanel === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMobilePanel(tab.id)}
              className={`px-gutter-sm py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change ease-state-change ${
                active
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* 3-Pane Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        {/* Left Rail: Outline, Session Bookmarks & Document Info (3 cols) */}
        <aside
          aria-label="Document outline and information"
          className={`${
            mobilePanel === 'info' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-3 flex-col gap-gutter-md`}
        >
          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Outline &amp; Bookmarks
              </h2>
              <span
                className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                bookmarks
              </span>
            </div>

            {doc.outline?.length ? (
              <nav aria-label="Document sections" className="flex flex-col gap-gutter-xs">
                {doc.outline.map((item) => {
                  const isActive = activeOutlineId === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => goToPage(item.page)}
                      className={`w-full text-left px-gutter-sm py-gutter-xs rounded flex items-center justify-between gap-gutter-xs transition-colors duration-state-change ease-state-change ${
                        isActive
                          ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
                          : 'hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface'
                      }`}
                    >
                      <span
                        className={
                          isActive
                            ? 'font-label text-label-md'
                            : 'font-body text-body-sm'
                        }
                      >
                        {item.title}
                      </span>
                      <span
                        className={`font-mono text-mono-sm tabular-nums ${
                          isActive
                            ? ''
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        p. {item.page}
                      </span>
                    </button>
                  )
                })}
              </nav>
            ) : (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No outline available for this resource.
              </p>
            )}

            <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Session Bookmarks
              </span>
              {savedBookmarks.length > 0 ? (
                <div className="flex flex-wrap gap-gutter-xs">
                  {savedBookmarks.map((pageNum) => {
                    const isCurrent = pageNum === currentPage
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => goToPage(pageNum)}
                        className={`px-gutter-sm py-gutter-xs rounded-full font-mono text-mono-sm tabular-nums ${
                          isCurrent
                            ? 'bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                            : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                        }`}
                      >
                        ★ p. {pageNum}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No pages bookmarked in this session.
                </span>
              )}
            </div>
          </section>

          {/* Document Information Panel */}
          <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Document Info
            </h2>
            <div className="flex flex-col gap-gutter-xs font-body text-body-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Course
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                  {doc.courseCode || doc.resource.courseCode}
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Uploaded by
                </span>
                <span className="text-light-on-surface dark:text-dark-on-surface">
                  {doc.ownerName || doc.resource.owner.name} (
                  {doc.ownerRating || doc.resource.owner.rating.toFixed(1)} ★)
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Published
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {doc.publishedLabel || doc.resource.createdAt}
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  File size
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {doc.fileSize || '—'} · PDF
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Access
                </span>
                <span className="font-label text-label-sm text-success dark:text-success-container">
                  {doc.unavailable
                    ? 'Restricted'
                    : doc.isDownloadable
                      ? 'Downloadable'
                      : 'View-only'}
                </span>
              </div>
            </div>
          </section>
        </aside>

        {/* Central PDF Reading Area (5 cols on desktop) */}
        <section
          aria-label="PDF document viewer"
          className={`${
            mobilePanel === 'pdf' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-5 flex-col gap-gutter-sm`}
        >
          {/* PDF Controls Toolbar */}
          <div className="p-gutter-sm rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
              {/* Page Navigation */}
              <div className="inline-flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage <= 1 || doc.unavailable}
                  aria-label="Previous page"
                  className="w-8 h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low inline-flex items-center justify-center hover:border-light-outline dark:hover:border-dark-outline disabled:opacity-40"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    chevron_left
                  </span>
                </button>
                <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage >= totalPages || doc.unavailable}
                  aria-label="Next page"
                  className="w-8 h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low inline-flex items-center justify-center hover:border-light-outline dark:hover:border-dark-outline disabled:opacity-40"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    chevron_right
                  </span>
                </button>
              </div>

              {/* Zoom & Session Bookmark Controls */}
              <div className="inline-flex items-center gap-gutter-xs">
                <button
                  type="button"
                  onClick={() => handleAdjustZoom(-10)}
                  disabled={zoom <= 70 || doc.unavailable}
                  aria-label="Zoom out"
                  className="w-8 h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low inline-flex items-center justify-center disabled:opacity-40"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    zoom_out
                  </span>
                </button>
                <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {fitWidth ? 'Fit' : `${zoom}%`}
                </span>
                <button
                  type="button"
                  onClick={() => handleAdjustZoom(10)}
                  disabled={zoom >= 150 || doc.unavailable}
                  aria-label="Zoom in"
                  className="w-8 h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low inline-flex items-center justify-center disabled:opacity-40"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    zoom_in
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleFitWidth}
                  disabled={doc.unavailable}
                  className="px-gutter-sm h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-label text-label-sm text-light-on-surface dark:text-dark-on-surface disabled:opacity-40"
                >
                  Fit Width
                </button>
                <button
                  type="button"
                  onClick={handleToggleBookmark}
                  disabled={doc.unavailable}
                  aria-label={
                    isCurrentBookmarked
                      ? 'Remove page bookmark'
                      : 'Bookmark current page'
                  }
                  aria-pressed={isCurrentBookmarked}
                  className={`w-8 h-8 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low inline-flex items-center justify-center disabled:opacity-40 ${
                    isCurrentBookmarked
                      ? 'text-light-secondary dark:text-dark-secondary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  <span
                    className="material-symbols-outlined text-title-md"
                    style={
                      isCurrentBookmarked
                        ? { fontVariationSettings: "'FILL' 1" }
                        : undefined
                    }
                    aria-hidden="true"
                  >
                    bookmark
                  </span>
                </button>
              </div>
            </div>

            {/* Search Within Document */}
            <div className="flex items-center gap-gutter-xs">
              <div className="relative flex-1">
                <span
                  className="material-symbols-outlined text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  disabled={doc.unavailable}
                  aria-label="Search within PDF"
                  placeholder="Search within PDF..."
                  className="w-full pl-9 pr-3 py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </div>
              <span className="px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                {matchStats.totalMatches}{' '}
                {matchStats.totalMatches === 1 ? 'match' : 'matches'}
              </span>
            </div>
          </div>

          {/* Reading State: Rendered Sample Page */}
          {viewerState === 'reading' && pageContent ? (
            <div className="p-gutter-md rounded-lg bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center overflow-x-auto">
              <article
                className="w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md transition-[font-size] duration-state-change"
                style={{ fontSize: `${zoom}%` }}
              >
                <div className="flex items-center justify-between pb-gutter-xs border-b border-light-outline-variant dark:border-dark-outline-variant font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span>
                    {doc.courseCode} · {doc.resource.title}
                  </span>
                  <span className="tabular-nums">Page {currentPage}</span>
                </div>

                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  {renderHighlightedText(pageContent.sectionTitle, searchQuery)}
                </h2>

                {pageContent.paragraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className="font-body text-light-on-surface dark:text-dark-on-surface leading-relaxed text-[0.95em]"
                  >
                    {renderHighlightedText(paragraph, searchQuery)}
                  </p>
                ))}

                {pageContent.calloutTitle ? (
                  <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-light-primary dark:text-dark-primary">
                      {renderHighlightedText(pageContent.calloutTitle, searchQuery)}
                    </span>
                    {pageContent.calloutLines?.map((line, lineIdx) => (
                      <span
                        key={lineIdx}
                        className={`font-mono text-mono-sm ${
                          lineIdx === 0
                            ? 'text-light-on-surface dark:text-dark-on-surface'
                            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        {renderHighlightedText(line, searchQuery)}
                      </span>
                    ))}
                  </div>
                ) : null}
              </article>
            </div>
          ) : null}

          {/* Loading State */}
          {viewerState === 'loading' ? (
            <div className="p-gutter-xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center text-center gap-gutter-md">
              <span className="w-10 h-10 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  hourglass_top
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs w-full max-w-xs">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Rendering PDF page...
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  Loading page {currentPage} of {totalPages} ({doc.fileSize || '—'})
                </span>
                <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden mt-gutter-xs">
                  <div
                    className="h-2 rounded-full bg-light-primary dark:bg-dark-primary"
                    style={{ width: '55%' }}
                  />
                </div>
              </div>
            </div>
          ) : null}

          {/* Document Unavailable State */}
          {viewerState === 'unavailable' ? (
            <div className="p-gutter-xl rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center text-center gap-gutter-sm">
              <span className="w-11 h-11 rounded-full bg-warning-container text-on-warning-container inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  lock
                </span>
              </span>
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Document Unavailable
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-sm">
                {doc.unavailable
                  ? 'This listing is a physical resource with no attached PDF preview. Open Resource Detail to request a loan, or browse digital resources in the catalog.'
                  : 'This resource was removed or restricted by its uploader. Return to the campus catalog to find another verified guide.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
                <Link
                  to="/discover"
                  className="px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                >
                  Back to Catalog
                </Link>
              </div>
            </div>
          ) : null}

          {/* PDF Rendering Error State */}
          {viewerState === 'error' ? (
            <div className="p-gutter-xl rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error dark:border-dark-error flex flex-col items-center text-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                broken_image
              </span>
              <h2 className="font-headline text-title-lg">PDF Rendering Error</h2>
              <p className="font-body text-body-md max-w-sm">
                We could not render page {currentPage} in-browser due to an embedded font stream error. You can retry rendering or return to the resource page.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() =>
                    setViewerState(doc.unavailable ? 'unavailable' : 'reading')
                  }
                >
                  Retry Render
                </Button>
                <Link
                  to={`/resources/${resourceId}`}
                  className="px-gutter-md py-gutter-xs rounded border border-light-error/40 dark:border-dark-error/40 font-label text-label-md"
                >
                  Resource Detail
                </Link>
              </div>
            </div>
          ) : null}
        </section>

        {/* Right Rail: AI Tutor Side Panel (4 cols on desktop) */}
        <aside
          aria-label="AI Tutor PDF Q&A"
          className={`${
            mobilePanel === 'ai' ? 'flex' : 'hidden'
          } lg:flex lg:col-span-4 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex-col gap-gutter-md`}
        >
          <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
            <div className="flex items-center gap-gutter-xs">
              <span
                className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                auto_awesome
              </span>
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                AI Tutor · PDF Q&amp;A
              </h2>
            </div>
            <StatusChip tone="primary">Local Demo</StatusChip>
          </div>

          {/* Suggested Prompts */}
          {doc.suggestedPrompts?.length ? (
            <div className="flex flex-wrap gap-gutter-xs">
              {doc.suggestedPrompts.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handlePresetPrompt(item.prompt)}
                  className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                >
                  {item.label}
                </button>
              ))}
            </div>
          ) : null}

          {/* AI Conversation Thread */}
          <div className="flex flex-col gap-gutter-sm max-h-96 overflow-y-auto">
            {aiMessages.map((msg) =>
              msg.sender === 'user' ? (
                <div
                  key={msg.id}
                  className="self-end max-w-xs p-gutter-sm rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-body text-body-sm"
                >
                  {msg.text}
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="p-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs"
                >
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                      AI Tutor (Demo)
                    </span>
                    <button
                      type="button"
                      onClick={() => goToPage(msg.sourcePage || currentPage)}
                      className="px-gutter-xs rounded bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container font-mono text-mono-sm tabular-nums"
                    >
                      {msg.sourceLabel}
                    </button>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                    {msg.text}
                  </p>
                </div>
              ),
            )}
          </div>

          {/* Ask AI Input */}
          <form
            onSubmit={handleSubmitAiQuestion}
            className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center gap-gutter-xs"
          >
            <input
              ref={aiInputRef}
              type="text"
              value={aiQuestion}
              onChange={(event) => setAiQuestion(event.target.value)}
              disabled={doc.unavailable}
              aria-label="Ask AI about this PDF"
              placeholder="Ask about this PDF..."
              className="flex-1 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
            />
            <Button
              variant="primary"
              size="sm"
              type="submit"
              disabled={doc.unavailable}
            >
              Ask AI
            </Button>
          </form>
        </aside>
      </div>

      <Toast
        open={toast.open}
        message={toast.message}
        tone={toast.tone}
        icon={toast.icon}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
      />
    </div>
  )
}

export default function PdfWorkspace() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const modeParam = searchParams.get('mode')

  const doc = useMemo(
    () => getWorkspaceDocument(id, modeParam),
    [id, modeParam],
  )

  return (
    <PdfWorkspaceContent
      key={`${id || 'unknown'}-${modeParam || 'default'}`}
      resourceId={id}
      doc={doc}
    />
  )
}
