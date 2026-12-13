import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import { getMockResourceById } from '../../routes/services/resourcesService'

const PREVIEW_MODE_OVERRIDES = {
  physical: {
    typeTone: 'secondary',
    typeIcon: 'menu_book',
    typeLabel: 'Physical Resource',
    permissionBadge: null,
    attr2Label: 'Condition',
    attr2Value: 'Near-Mint Hardcover',
    attr3Label: 'Coordination',
    attr3Value: 'Dual Handover & Return',
    actionNote:
      'Physical resource. Propose pickup and return dates with the owner; both parties confirm handover and return.',
    ctaIcon: 'handshake',
    ctaLabel: 'Request to Borrow',
  },
  'digital-view': {
    typeTone: 'neutral',
    typeIcon: 'picture_as_pdf',
    typeLabel: 'Digital Resource',
    permissionBadge: { icon: 'visibility', label: 'View-only PDF' },
    attr2Label: 'Access Permission',
    attr2Value: 'View-only (No Download)',
    attr3Label: 'AI Tutor',
    attr3Value: 'Enabled for Q&A',
    actionNote:
      'Owner set this digital PDF to View-only. Read in-browser or ask AI Tutor questions without downloading.',
    ctaIcon: 'visibility',
    ctaLabel: 'Open View-Only PDF',
  },
  'digital-download': {
    typeTone: 'neutral',
    typeIcon: 'picture_as_pdf',
    typeLabel: 'Digital Resource',
    permissionBadge: { icon: 'download', label: 'Downloadable' },
    attr2Label: 'Access Permission',
    attr2Value: 'Downloadable PDF',
    attr3Label: 'AI Tutor',
    attr3Value: 'Enabled for Q&A',
    actionNote:
      'Owner enabled downloads for this PDF. Open in-browser, download for offline study, or ask AI Tutor.',
    ctaIcon: 'download',
    ctaLabel: 'Download PDF',
  },
}

export default function ResourceDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const resource = useMemo(() => getMockResourceById(id), [id])

  const [modeSelection, setModeSelection] = useState({ id: null, mode: null })
  const [bookmarkedIds, setBookmarkedIds] = useState({})
  const [failedImageSrc, setFailedImageSrc] = useState(null)
  const [toastState, setToastState] = useState({ open: false, message: '' })

  const previewMode =
    modeSelection.id === id && modeSelection.mode
      ? modeSelection.mode
      : resource?.accessMode || 'physical'
  const bookmarked = Boolean(resource && bookmarkedIds[resource.id])
  const imgFailed = Boolean(resource && failedImageSrc === resource.coverImage)

  useEffect(() => {
    document.title = resource
      ? `AccessHub — ${resource.title}`
      : 'AccessHub — Resource Not Found'
  }, [resource])

  useEffect(() => {
    if (!toastState.open) return undefined
    const timer = setTimeout(() => {
      setToastState({ open: false, message: '' })
    }, 3500)
    return () => clearTimeout(timer)
  }, [toastState.open])

  if (!resource) {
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
          title="Resource not found"
          description="The requested campus resource could not be found in the current catalog."
          action={
            <Link
              to="/discover"
              className="px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-md transition-colors duration-state-change ease-state-change"
            >
              Return to Catalog
            </Link>
          }
        />
      </div>
    )
  }

  const isDefaultMode = previewMode === resource.accessMode
  const modeConfig = PREVIEW_MODE_OVERRIDES[previewMode] || PREVIEW_MODE_OVERRIDES.physical

  const displayTitle = isDefaultMode
    ? resource.fullTitle
    : previewMode === 'physical'
      ? resource.format === 'physical'
        ? resource.fullTitle
        : 'Introduction to Algorithms (CLRS, 4th Edition)'
      : resource.format === 'digital'
        ? resource.fullTitle
        : `${resource.courseCode} Study Notes & Practice Guide`

  const displayMeta = isDefaultMode
    ? resource.detailMeta
    : previewMode === 'physical'
      ? 'Hardcover Textbook · 1,312 pages · 14-day standard loan'
      : 'Digital PDF · 34 pages · 5.1 MB'

  const attr2Label = isDefaultMode ? resource.attr2Label : modeConfig.attr2Label
  const attr2Value = isDefaultMode ? resource.attr2Value : modeConfig.attr2Value
  const attr3Label = isDefaultMode ? resource.attr3Label : modeConfig.attr3Label
  const attr3Value = isDefaultMode ? resource.attr3Value : modeConfig.attr3Value
  const showCover = previewMode === 'physical' && resource.coverImage && !imgFailed

  function handlePrimaryAction() {
    if (previewMode === 'physical') {
      navigate(`/resources/${resource.id}/borrow`)
      return
    }
    navigate(`/resources/${resource.id}/read?mode=${previewMode}`)
  }

  function handleToggleBookmark() {
    if (!resource) return
    const next = !bookmarked
    setBookmarkedIds((prev) => ({ ...prev, [resource.id]: next }))
    setToastState({
      open: true,
      message: next ? 'Saved resource to bookmarks.' : 'Removed resource from bookmarks.',
    })
  }

  return (
    <>
      {/* Contextual Back Link + Resource Type Preview Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Link
          to="/discover"
          className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Catalog</span>
        </Link>

        <div
          className="flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
          role="group"
          aria-label="Preview resource type"
        >
          <span className="px-gutter-sm font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Preview:
          </span>
          {[
            { id: 'physical', label: 'Physical Book' },
            { id: 'digital-view', label: 'Digital (View-only)' },
            { id: 'digital-download', label: 'Digital (Downloadable)' },
          ].map((modeBtn) => (
            <button
              key={modeBtn.id}
              type="button"
              onClick={() => setModeSelection({ id, mode: modeBtn.id })}
              className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm ${
                previewMode === modeBtn.id
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {modeBtn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Detail Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-gutter-lg items-start">
        {/* Left Column: Resource Details */}
        <section
          aria-labelledby="resource-title"
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <header className="flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <StatusChip tone={modeConfig.typeTone} icon={modeConfig.typeIcon}>
                  {modeConfig.typeLabel}
                </StatusChip>
                {modeConfig.permissionBadge ? (
                  <StatusChip tone="neutral" icon={modeConfig.permissionBadge.icon}>
                    {modeConfig.permissionBadge.label}
                  </StatusChip>
                ) : null}
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                  {resource.courseCode} · {resource.department}
                </span>
              </div>
              <StatusChip tone={resource.availabilityTone} mono>
                {resource.availabilityLabel}
              </StatusChip>
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-gutter-md">
              {showCover ? (
                <div className="w-24 sm:w-28 aspect-[3/4] rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shrink-0">
                  <img
                    src={resource.coverImage}
                    alt={resource.coverAlt}
                    onError={() => setFailedImageSrc(resource.coverImage)}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : null}
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <h1
                  id="resource-title"
                  className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance"
                >
                  {displayTitle}
                </h1>
                <p className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {displayMeta}
                </p>
              </div>
            </div>
          </header>

          <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Description
            </h2>
            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty max-w-prose">
              {resource.description}
            </p>
          </div>

          {/* Metadata Attributes */}
          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Category &amp; Year
              </dt>
              <dd className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {resource.category} · {resource.yearLabel}
              </dd>
            </div>
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {attr2Label}
              </dt>
              <dd className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {attr2Value}
              </dd>
            </div>
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {attr3Label}
              </dt>
              <dd className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {attr3Value}
              </dd>
            </div>
          </dl>
        </section>

        {/* Right Column: Action Card & Owner Reputation */}
        <aside className="flex flex-col gap-gutter-md">
          {/* Primary Action Card */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Access &amp; Borrowing
              </span>
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                {modeConfig.actionNote}
              </p>
            </div>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              icon={modeConfig.ctaIcon}
              onClick={handlePrimaryAction}
            >
              {modeConfig.ctaLabel}
            </Button>

            <Button
              variant="secondary"
              size="lg"
              fullWidth
              onClick={handleToggleBookmark}
            >
              <span
                className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                style={bookmarked ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                {bookmarked ? 'bookmark' : 'bookmark_border'}
              </span>
              <span>{bookmarked ? 'Saved to Bookmarks' : 'Save to Bookmarks'}</span>
            </Button>
          </div>

          {/* Owner Profile & Reputation Card */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Resource Owner
            </h2>
            <div className="flex items-center gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-headline text-title-md shrink-0">
                {resource.owner.initials}
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                  {resource.owner.name}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                  {resource.owner.departmentShort} · {resource.owner.yearLabel} ·{' '}
                  {resource.owner.domain}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Reputation
                </span>
                <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {resource.owner.rating.toFixed(1)} ★ ({resource.owner.activityLabel})
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Punctuality
                </span>
                <span className="font-mono text-mono-md text-success dark:text-success-container tabular-nums">
                  {resource.owner.punctuality}
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Toast
        open={toastState.open}
        message={toastState.message}
        onClose={() => setToastState({ open: false, message: '' })}
      />
    </>
  )
}
