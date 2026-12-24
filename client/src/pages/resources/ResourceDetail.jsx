import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { Modal } from '../../components/common/Modal'
import { ProtectedCoverImage } from '../../components/common/ProtectedCoverImage'
import { SkeletonCard } from '../../components/common/SkeletonCard'
import { StatusChip } from '../../components/common/StatusChip'
import { useAuth } from '../../routes/hooks/useAuth'
import { useToast } from '../../routes/hooks/useToast'
import {
  formatAvailabilityBadge,
  formatFileSize,
  getResourceById,
  getResourceDocument,
  getResourceTypeIcon,
  getUserInitials,
} from '../../routes/services/resourceService'

function buildSubtitleMeta(resource) {
  if (!resource) return ''
  if (resource.format === 'physical') {
    return [
      resource.resourceType,
      resource.editionOrTerm || null,
      resource.lendingDurationDays
        ? `${resource.lendingDurationDays}-day lending limit`
        : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return [
    resource.resourceType,
    resource.documentFile?.sizeBytes
      ? formatFileSize(resource.documentFile.sizeBytes)
      : null,
    resource.accessPermission === 'view-only' ? 'View-only PDF' : 'Downloadable PDF',
  ]
    .filter(Boolean)
    .join(' · ')
}

function getVisibilityLabel(visibility) {
  switch (visibility) {
    case 'campus':
      return 'Campus-wide (bitsathy.ac.in)'
    case 'department':
      return 'Department only'
    case 'course':
      return 'Course-specific'
    default:
      return visibility || 'Campus-wide'
  }
}

export default function ResourceDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { accessToken, refreshSession } = useAuth()
  const { showToast } = useToast()

  const [resource, setResource] = useState(null)
  const [loading, setLoading] = useState(true)
  const [errorState, setErrorState] = useState(null) // { status, code, message }
  const [reloadNonce, setReloadNonce] = useState(0)

  const [coverUnavailable, setCoverUnavailable] = useState(false)
  const [docLoadingMode, setDocLoadingMode] = useState(null) // 'view' | 'download' | null
  const [docError, setDocError] = useState('')
  const [viewerOpen, setViewerOpen] = useState(false)
  const [viewerObjectUrl, setViewerObjectUrl] = useState(null)

  const viewerObjectUrlRef = useRef(null)

  function revokeViewerObjectUrl() {
    if (viewerObjectUrlRef.current) {
      URL.revokeObjectURL(viewerObjectUrlRef.current)
      viewerObjectUrlRef.current = null
    }
    setViewerObjectUrl(null)
  }

  useEffect(() => {
    return () => {
      if (viewerObjectUrlRef.current) {
        URL.revokeObjectURL(viewerObjectUrlRef.current)
        viewerObjectUrlRef.current = null
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void reloadNonce

    async function fetchDetail() {
      setLoading(true)
      setErrorState(null)
      setCoverUnavailable(false)
      setDocError('')
      setViewerOpen(false)
      if (viewerObjectUrlRef.current) {
        URL.revokeObjectURL(viewerObjectUrlRef.current)
        viewerObjectUrlRef.current = null
      }
      setViewerObjectUrl(null)

      const result = await getResourceById({
        resourceId: id,
        accessToken,
        refreshSession,
        signal: controller.signal,
      })

      if (controller.signal.aborted) return

      if (!result.ok || !result.resource) {
        setResource(null)
        setErrorState({
          status: result.status,
          code: result.code,
          message: result.message || 'Unable to load resource details.',
        })
        setLoading(false)
        return
      }

      setResource(result.resource)
      setLoading(false)
    }

    fetchDetail()

    return () => {
      controller.abort()
    }
  }, [id, accessToken, refreshSession, reloadNonce])

  useEffect(() => {
    if (loading) {
      document.title = 'AccessHub — Loading Resource...'
      return
    }
    document.title = resource
      ? `AccessHub — ${resource.title}`
      : 'AccessHub — Resource Unavailable'
  }, [loading, resource])

  async function handleViewPdf() {
    if (!resource || docLoadingMode) return
    setDocError('')
    setDocLoadingMode('view')
    try {
      const result = await getResourceDocument({
        resourceId: resource.id,
        documentUrl: resource.documentFile?.url,
        download: false,
        accessToken,
        refreshSession,
      })

      if (!result.ok || !result.objectUrl) {
        setDocError(result.message || 'Unable to open PDF document.')
        if (result.unauthorized) {
          showToast('Session expired. Please sign in again.', { tone: 'error' })
        }
        return
      }

      revokeViewerObjectUrl()
      viewerObjectUrlRef.current = result.objectUrl
      setViewerObjectUrl(result.objectUrl)
      setViewerOpen(true)
    } finally {
      setDocLoadingMode(null)
    }
  }

  async function handleDownloadPdf() {
    if (!resource || docLoadingMode) return
    if (resource.accessPermission !== 'downloadable') {
      setDocError('Downloads are disabled for view-only resources.')
      return
    }

    setDocError('')
    setDocLoadingMode('download')
    try {
      const result = await getResourceDocument({
        resourceId: resource.id,
        documentUrl: resource.documentFile?.url,
        download: true,
        accessToken,
        refreshSession,
      })

      if (!result.ok || !result.objectUrl) {
        setDocError(result.message || 'Unable to download PDF document.')
        if (result.unauthorized) {
          showToast('Session expired. Please sign in again.', { tone: 'error' })
        }
        return
      }

      const anchor = document.createElement('a')
      anchor.href = result.objectUrl
      anchor.download = resource.documentFile?.originalName || `${resource.slug || 'resource'}.pdf`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()

      setTimeout(() => {
        URL.revokeObjectURL(result.objectUrl)
      }, 2000)

      showToast('PDF download started.', { tone: 'success' })
    } finally {
      setDocLoadingMode(null)
    }
  }

  function handleCloseViewer() {
    setViewerOpen(false)
    revokeViewerObjectUrl()
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-gutter-lg" aria-busy="true">
        <Link
          to="/discover"
          className="inline-flex self-start items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Catalog</span>
        </Link>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-gutter-lg items-start">
          <SkeletonCard className="min-h-[320px]" />
          <SkeletonCard className="min-h-[240px]" />
        </div>
      </div>
    )
  }

  if (errorState || !resource) {
    const isNotFound = errorState?.status === 404 || errorState?.status === 400
    const isForbidden = errorState?.status === 403
    const isUnauthorized = errorState?.status === 401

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
          icon={isForbidden ? 'lock' : isUnauthorized ? 'account_circle' : 'search_off'}
          title={
            isNotFound
              ? 'Resource not found'
              : isForbidden
                ? 'Restricted campus resource'
                : isUnauthorized
                  ? 'Session expired'
                  : 'Unable to load resource'
          }
          description={
            errorState?.message ||
            'The requested campus resource could not be loaded.'
          }
          action={
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <Link
                to="/discover"
                className="px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-md transition-colors duration-state-change ease-state-change"
              >
                Return to Catalog
              </Link>
              {isUnauthorized ? (
                <Button variant="secondary" onClick={() => navigate('/sign-in')}>
                  Sign In
                </Button>
              ) : !isNotFound && !isForbidden ? (
                <Button
                  variant="secondary"
                  onClick={() => setReloadNonce((prev) => prev + 1)}
                >
                  Retry
                </Button>
              ) : null}
            </div>
          }
        />
      </div>
    )
  }

  const isPhysical = resource.format === 'physical'
  const isViewOnly = resource.accessPermission === 'view-only'
  const availabilityBadge = formatAvailabilityBadge(resource.availabilityStatus)
  const typeIcon = getResourceTypeIcon(resource)
  const ownerName = resource.owner?.fullName || 'Campus Contributor'
  const ownerInitials = getUserInitials(ownerName)
  const ownerMetaParts = [
    resource.owner?.department || resource.department,
    resource.owner?.academicYear || null,
  ].filter(Boolean)

  return (
    <>
      {/* Back Link */}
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

        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {resource.slug}
        </span>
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
                <StatusChip tone={isPhysical ? 'secondary' : 'neutral'} icon={typeIcon}>
                  {isPhysical ? 'Physical Resource' : 'Digital Resource'}
                </StatusChip>
                {!isPhysical ? (
                  <StatusChip
                    tone="neutral"
                    icon={isViewOnly ? 'visibility' : 'download'}
                  >
                    {isViewOnly ? 'View-only PDF' : 'Downloadable'}
                  </StatusChip>
                ) : null}
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                  {[resource.courseCode || null, resource.department]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
              <StatusChip tone={availabilityBadge.tone} mono>
                {availabilityBadge.label}
              </StatusChip>
            </div>

            <div className="flex flex-col sm:flex-row items-start gap-gutter-md">
              {isPhysical && resource.coverImage?.url && !coverUnavailable ? (
                <div className="w-24 sm:w-28 aspect-[3/4] rounded-md overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shrink-0">
                  <ProtectedCoverImage
                    resourceId={resource.id}
                    coverUrl={resource.coverImage.url}
                    alt={`Front cover of ${resource.title}`}
                    className="w-full h-full object-cover"
                    fallbackClassName="w-full h-full"
                    onUnavailable={() => setCoverUnavailable(true)}
                  />
                </div>
              ) : null}
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <h1
                  id="resource-title"
                  className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance"
                >
                  {resource.title}
                </h1>
                <p className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {buildSubtitleMeta(resource)}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Author / Contributor: {resource.authorName}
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
                Subject &amp; Year
              </dt>
              <dd className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                {resource.subject} · {resource.academicYear}
              </dd>
            </div>

            {isPhysical ? (
              <>
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Condition
                  </dt>
                  <dd className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    {resource.condition}
                  </dd>
                </div>
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Lending Window
                  </dt>
                  <dd className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    {resource.lendingDurationDays} days · {getVisibilityLabel(resource.visibility)}
                  </dd>
                </div>
              </>
            ) : (
              <>
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Access Permission
                  </dt>
                  <dd className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    {isViewOnly ? 'View-only (No Download)' : 'Downloadable PDF'}
                  </dd>
                </div>
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                  <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Visibility &amp; File
                  </dt>
                  <dd className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface break-all">
                    {getVisibilityLabel(resource.visibility)}
                    {resource.documentFile?.originalName
                      ? ` · ${resource.documentFile.originalName}`
                      : ''}
                  </dd>
                </div>
              </>
            )}
          </dl>
        </section>

        {/* Right Column: Protected Access Card & Owner Card */}
        <aside className="flex flex-col gap-gutter-md">
          {/* Primary Access Card */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {isPhysical ? 'Borrowing & Handover' : 'Protected Document Access'}
              </span>
              <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface text-pretty">
                {isPhysical
                  ? 'Physical campus resource. In-person borrowing workflow will be connected in the upcoming borrowing milestone.'
                  : isViewOnly
                    ? 'The contributor set this PDF to view-only. Read it inline through your authenticated session; server downloads are disabled (in-browser viewing does not block screenshots or browser-level saving).'
                    : 'Authenticated access enabled. Open the PDF inline or download a copy via the protected document endpoint.'}
              </p>
            </div>

            {docError ? (
              <AlertBanner
                tone="error"
                message={docError}
                onDismiss={() => setDocError('')}
              />
            ) : null}

            {isPhysical ? (
              <Button
                variant="primary"
                size="lg"
                fullWidth
                icon="handshake"
                onClick={() =>
                  showToast(
                    'Borrow request backend workflow will be connected in the next phase.',
                    { tone: 'info' },
                  )
                }
              >
                Request to Borrow
              </Button>
            ) : (
              <div className="flex flex-col gap-gutter-sm">
                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  icon="visibility"
                  disabled={Boolean(docLoadingMode) || !resource.documentFile?.url}
                  onClick={handleViewPdf}
                >
                  {docLoadingMode === 'view' ? 'Opening PDF...' : 'Open Inline PDF Viewer'}
                </Button>

                {resource.accessPermission === 'downloadable' ? (
                  <Button
                    variant="secondary"
                    size="lg"
                    fullWidth
                    icon="download"
                    disabled={Boolean(docLoadingMode) || !resource.documentFile?.url}
                    onClick={handleDownloadPdf}
                  >
                    {docLoadingMode === 'download' ? 'Downloading...' : 'Download PDF'}
                  </Button>
                ) : null}
              </div>
            )}
          </div>

          {/* Owner Profile Card (Real Safe API Metadata Only) */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Shared By
            </h2>
            <div className="flex items-center gap-gutter-md">
              <span className="w-12 h-12 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-headline text-title-md shrink-0">
                {ownerInitials}
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface truncate">
                  {ownerName}
                </span>
                {ownerMetaParts.length > 0 ? (
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {ownerMetaParts.join(' · ')}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Authenticated Inline PDF Viewer Modal */}
      <Modal
        open={viewerOpen}
        onClose={handleCloseViewer}
        title={resource.title}
        subtitle={
          isViewOnly
            ? 'View-only mode (download action disabled on server)'
            : resource.documentFile?.originalName || 'PDF Document'
        }
        size="xl"
        className="max-w-5xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm w-full">
            {resource.accessPermission === 'downloadable' ? (
              <Button
                variant="secondary"
                icon="download"
                disabled={Boolean(docLoadingMode)}
                onClick={handleDownloadPdf}
              >
                Download PDF
              </Button>
            ) : (
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                View-only access
              </span>
            )}
            <Button variant="primary" onClick={handleCloseViewer}>
              Close Viewer
            </Button>
          </div>
        }
      >
        {viewerObjectUrl ? (
          <div className="w-full h-[70vh] rounded border border-light-outline-variant dark:border-dark-outline-variant overflow-hidden bg-light-surface-container dark:bg-dark-surface-container">
            <iframe
              title={`PDF viewer for ${resource.title}`}
              src={
                isViewOnly
                  ? `${viewerObjectUrl}#toolbar=0&navpanes=0`
                  : viewerObjectUrl
              }
              className="w-full h-full border-0"
            />
          </div>
        ) : null}
      </Modal>
    </>
  )
}
