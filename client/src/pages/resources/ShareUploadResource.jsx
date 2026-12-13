import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { StatusChip } from '../../components/common/StatusChip'
import { createLocalSharedResource } from '../../routes/services/resourcesService'

const SAMPLE_COVER_URL =
  'https://lh3.googleusercontent.com/aida/ALJJyrCul5qz0W90JqQ69tEqfmN7PoOGY8oRWXJECc2No0oydZJBjNcyIyvz5sF3RQaJV90KhQJCKaL1pPPbYHvD9dLejqljtTXHEXJ07YcgTfzmnBOmXO_js6gWXA0lsa0-7q0m6jm4mrWArpoVi0dVC5cPtHUvtg77cMqwAQ87uqezxHCk8buPYUnlBBuNR3POVXDNsiEwyCgDBIYRMLSK2ZaCPCO5mv5wh-Wb1NzKPKHb69GDzIzTZq1ckcnFw2jH_Q'

const MAX_COVER_BYTES = 10 * 1024 * 1024
const MAX_DOC_BYTES = 25 * 1024 * 1024

function CoverImagePreview({ src, alt, className = '' }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-gutter-xs bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant p-gutter-sm text-center ${className}`}
      >
        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
          menu_book
        </span>
        <span className="font-mono text-mono-sm">Book Cover Frame</span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  )
}

export default function ShareUploadResource() {
  const [activeType, setActiveType] = useState('physical')

  // Physical resource state
  const [physTitle, setPhysTitle] = useState('')
  const [physCourseMeta, setPhysCourseMeta] = useState('')
  const [physDescription, setPhysDescription] = useState('')
  const [physCategory, setPhysCategory] = useState('Physical Textbook')
  const [physYear, setPhysYear] = useState('3rd Year')
  const [physCondition, setPhysCondition] = useState('Excellent / Near-Mint')
  const [physDuration, setPhysDuration] = useState('14 days')
  const [availableNow, setAvailableNow] = useState(true)
  const [physError, setPhysError] = useState('')
  const [publishedPhysical, setPublishedPhysical] = useState(null)

  // Book cover capture / scanner / upload state
  const [coverView, setCoverView] = useState('empty') // 'empty' | 'camera' | 'scan' | 'preview'
  const [coverSource, setCoverSource] = useState(null) // 'camera' | 'scan' | 'upload' | null
  const [coverConfirmed, setCoverConfirmed] = useState(false)
  const [coverImageSrc, setCoverImageSrc] = useState(SAMPLE_COVER_URL)
  const [coverFilename, setCoverFilename] = useState('book_cover_algorithms.jpg')
  const [coverSourceTag, setCoverSourceTag] = useState('Uploaded · 1.4 MB')
  const [coverError, setCoverError] = useState('')
  const [scanAutoCorrect, setScanAutoCorrect] = useState(true)
  const [cameraReady, setCameraReady] = useState(false)

  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const coverInputRef = useRef(null)

  // Digital resource state
  const [digiTitle, setDigiTitle] = useState('')
  const [digiCategory, setDigiCategory] = useState('Study Notes (PDF)')
  const [digiYear, setDigiYear] = useState('4th Year')
  const [digiDescription, setDigiDescription] = useState('')
  const [digiPermission, setDigiPermission] = useState('downloadable')
  const [uploadState, setUploadState] = useState('progress')
  const [digiFileMeta, setDigiFileMeta] = useState({
    name: 'CS410_Concurrency_Guide.pdf',
    sizeLabel: '6.8 MB',
  })
  const [digiError, setDigiError] = useState('')
  const [publishedDigital, setPublishedDigital] = useState(null)
  const [digitalPreviewOpen, setDigitalPreviewOpen] = useState(false)

  useEffect(() => {
    document.title = 'AccessHub — Share / Upload Resource'
  }, [])

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    setCameraReady(false)
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
    }
  }, [])

  async function openCameraCapture() {
    setCoverError('')
    setCoverView('camera')
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        })
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
        setCameraReady(true)
      } catch {
        setCameraReady(false)
      }
    }
  }

  function switchCoverView(nextView) {
    if (nextView !== 'camera') {
      stopCameraStream()
    }
    setCoverView(nextView)
  }

  function captureCameraPhoto() {
    const videoEl = videoRef.current
    if (cameraReady && videoEl && videoEl.videoWidth > 0) {
      const canvas = document.createElement('canvas')
      canvas.width = videoEl.videoWidth
      canvas.height = videoEl.videoHeight
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(videoEl, 0, 0)
        setCoverImageSrc(canvas.toDataURL('image/jpeg', 0.9))
      }
    } else {
      setCoverImageSrc(SAMPLE_COVER_URL)
    }

    stopCameraStream()
    setCoverSource('camera')
    setCoverConfirmed(false)
    setCoverFilename('captured_book_cover.jpg')
    setCoverSourceTag('Camera Photo · 1.2 MB')
    setCoverView('preview')
  }

  function openCoverScanner() {
    setCoverError('')
    switchCoverView('scan')
  }

  function completeBookScan() {
    setCoverImageSrc(SAMPLE_COVER_URL)
    setCoverSource('scan')
    setCoverConfirmed(false)
    setCoverFilename('scanned_book_cover.jpg')
    setCoverSourceTag(
      scanAutoCorrect ? 'Scanned & Auto-Cropped · 1.4 MB' : 'Scanned (Original Frame) · 1.6 MB',
    )
    switchCoverView('preview')
  }

  function handleCoverFileSelect(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setCoverError('')

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    const extValid = /\.(jpe?g|png|webp)$/i.test(file.name)
    if (!allowedTypes.includes(file.type) && !extValid) {
      setCoverError(
        `Unsupported file format (${file.name}). Please select a JPG, JPEG, PNG, or WEBP image.`,
      )
      event.target.value = ''
      return
    }

    if (file.size > MAX_COVER_BYTES) {
      const mb = (file.size / (1024 * 1024)).toFixed(1)
      setCoverError(
        `File "${file.name}" (${mb} MB) exceeds the 10 MB limit. Please choose a smaller image.`,
      )
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = (loadEvent) => {
      setCoverImageSrc(String(loadEvent.target?.result || SAMPLE_COVER_URL))
      setCoverSource('upload')
      setCoverConfirmed(false)
      const sizeStr =
        file.size >= 1024 * 1024
          ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`
      setCoverFilename(file.name)
      setCoverSourceTag(`Uploaded · ${sizeStr}`)
      switchCoverView('preview')
    }
    reader.readAsDataURL(file)
  }

  function showSamplePreview() {
    setCoverError('')
    setCoverImageSrc(SAMPLE_COVER_URL)
    setCoverSource('upload')
    setCoverConfirmed(false)
    setCoverFilename('book_cover_algorithms.jpg')
    setCoverSourceTag('Uploaded · 1.4 MB')
    switchCoverView('preview')
  }

  function handleRetakeCover() {
    if (coverSource === 'scan') {
      openCoverScanner()
    } else if (coverSource === 'camera') {
      openCameraCapture()
    } else {
      switchCoverView('empty')
    }
  }

  function handleRemoveCover() {
    setCoverSource(null)
    setCoverConfirmed(false)
    setCoverError('')
    if (coverInputRef.current) coverInputRef.current.value = ''
    switchCoverView('empty')
  }

  function handlePublishPhysical(event) {
    event.preventDefault()
    if (!physTitle.trim() || !physCourseMeta.trim() || !physDescription.trim()) {
      setPhysError('Please complete the resource title, course code, and description.')
      return
    }
    setPhysError('')

    const hasPreviewCover = coverView === 'preview'
    if (hasPreviewCover && !coverConfirmed) {
      setCoverConfirmed(true)
    }

    const [coursePart, editionPart] = physCourseMeta.split('·').map((s) => s.trim())
    const created = createLocalSharedResource({
      format: 'physical',
      resourceType: physCategory,
      title: physTitle,
      category: 'Computer Science',
      courseCode: coursePart || physCourseMeta,
      yearLabel: physYear,
      editionOrTerm: editionPart || physCondition,
      description: physDescription,
      condition: physCondition,
      lendingDuration: physDuration,
      availableImmediately: availableNow,
      coverImage: hasPreviewCover || coverConfirmed ? coverImageSrc : null,
    })
    setPublishedPhysical({
      resource: created,
      withCover: hasPreviewCover || coverConfirmed,
    })
  }

  function handleDigitalFileSelect(event) {
    const file = event.target.files?.[0]
    if (!file) return
    setDigiError('')

    const validExt = /\.(pdf|docx|md)$/i.test(file.name)
    if (!validExt) {
      setDigiError(`"${file.name}" is unsupported. Upload a PDF, DOCX, or Markdown file.`)
      event.target.value = ''
      return
    }

    if (file.size > MAX_DOC_BYTES) {
      setUploadState('error')
      setDigiFileMeta({
        name: file.name,
        sizeLabel: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      })
      return
    }

    const mb = Math.max(0.1, file.size / (1024 * 1024)).toFixed(1)
    setDigiFileMeta({ name: file.name, sizeLabel: `${mb} MB` })
    setUploadState('ready')
  }

  function handlePublishDigital(event) {
    event.preventDefault()
    if (!digiTitle.trim() || !digiDescription.trim()) {
      setDigiError('Please enter a document title and description before publishing.')
      return
    }
    if (uploadState === 'error') {
      setDigiError('Resolve the file upload error before publishing.')
      return
    }
    setDigiError('')

    const created = createLocalSharedResource({
      format: 'digital',
      resourceType: digiCategory,
      title: digiTitle,
      category: 'Computer Science',
      courseCode: 'CS 410',
      yearLabel: digiYear,
      description: digiDescription,
      accessPermission: digiPermission === 'downloadable' ? 'Downloadable' : 'View-only',
      fileName: digiFileMeta.name,
      fileSizeLabel: digiFileMeta.sizeLabel,
    })
    setPublishedDigital(created)
  }

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-gutter-lg">
      {/* Header & Back Link */}
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <Link
            to="/discover"
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Catalog</span>
          </Link>

          <Link
            to="/share"
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              preview
            </span>
            <span>PDF Preview Publisher</span>
          </Link>
        </div>

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Share a Campus Resource
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Lend a physical textbook or handwritten notebook, or publish a digital PDF with custom access permissions.
            </p>
          </div>

          {/* Resource Type Tabs */}
          <div
            role="tablist"
            aria-label="Resource type"
            className="self-start md:self-auto shrink-0 inline-flex p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
          >
            {[
              { id: 'physical', label: 'Physical Resource' },
              { id: 'digital', label: 'Digital Resource' },
            ].map((tab) => {
              const selected = activeType === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveType(tab.id)}
                  className={`shrink-0 whitespace-nowrap px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change ease-state-change ${
                    selected
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* PHYSICAL RESOURCE FORM */}
      {activeType === 'physical' ? (
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-xl flex flex-col gap-gutter-lg">
          {physError ? <AlertBanner tone="error" message={physError} /> : null}

          <form noValidate onSubmit={handlePublishPhysical} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Resource title
                </span>
                <input
                  type="text"
                  required
                  value={physTitle}
                  onChange={(event) => setPhysTitle(event.target.value)}
                  placeholder="e.g., Introduction to Algorithms (4th Ed.)"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Course code &amp; edition / format
                </span>
                <input
                  type="text"
                  required
                  value={physCourseMeta}
                  onChange={(event) => setPhysCourseMeta(event.target.value)}
                  placeholder="e.g., CS 301 · Hardcover or Bound Notebook"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Description &amp; pickup details
              </span>
              <textarea
                rows={3}
                required
                value={physDescription}
                onChange={(event) => setPhysDescription(event.target.value)}
                placeholder="Describe annotations, missing pages if any, and preferred campus pickup spot..."
                className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Category
                </span>
                <select
                  value={physCategory}
                  onChange={(event) => setPhysCategory(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option>Physical Textbook</option>
                  <option>Handwritten Notes</option>
                  <option>Lab Manual</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Academic year
                </span>
                <select
                  value={physYear}
                  onChange={(event) => setPhysYear(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option>1st Year</option>
                  <option>2nd Year</option>
                  <option>3rd Year</option>
                  <option>4th Year</option>
                  <option>Graduate</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Condition
                </span>
                <select
                  value={physCondition}
                  onChange={(event) => setPhysCondition(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option>Excellent / Near-Mint</option>
                  <option>Good (Light notes)</option>
                  <option>Fair (Visible wear)</option>
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Lending duration
                </span>
                <select
                  value={physDuration}
                  onChange={(event) => setPhysDuration(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option>7 days</option>
                  <option>14 days</option>
                  <option>21 days</option>
                </select>
              </label>
            </div>

            {/* BOOK COVER CAPTURE & UPLOAD (OPTIONAL) */}
            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center gap-gutter-sm">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      Book Cover Photo
                    </span>
                    <StatusChip tone="neutral" mono>
                      Optional
                    </StatusChip>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Add a front-cover photo so borrowers can verify the edition and condition. Supports JPG, JPEG, PNG, and WEBP up to 10 MB.
                  </p>
                </div>

                {/* Cover State Preview Bar */}
                <div className="flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
                  <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Cover view:
                  </span>
                  <button
                    type="button"
                    onClick={() => switchCoverView('empty')}
                    className="px-gutter-xs py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    Methods
                  </button>
                  <button
                    type="button"
                    onClick={openCameraCapture}
                    className="px-gutter-xs py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    Camera
                  </button>
                  <button
                    type="button"
                    onClick={openCoverScanner}
                    className="px-gutter-xs py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    Scanner
                  </button>
                  <button
                    type="button"
                    onClick={showSamplePreview}
                    className="px-gutter-xs py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCoverError(
                        'Unsupported file format (cover_animated.gif). Please upload a JPG, JPEG, PNG, or WEBP image under 10 MB.',
                      )
                    }
                    className="px-gutter-xs py-1 rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    Invalid File
                  </button>
                </div>
              </div>

              {coverError ? (
                <AlertBanner
                  tone="error"
                  message={coverError}
                  onDismiss={() => setCoverError('')}
                />
              ) : null}

              {/* 3 Capture / Upload Methods */}
              {coverView === 'empty' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                  <button
                    type="button"
                    onClick={openCameraCapture}
                    className="p-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-light-primary dark:hover:border-dark-primary flex flex-col items-center text-center gap-gutter-xs transition-colors duration-state-change ease-state-change"
                  >
                    <span className="w-10 h-10 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        photo_camera
                      </span>
                    </span>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Take a Photo
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Open device camera to snap the cover
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={openCoverScanner}
                    className="p-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-light-primary dark:hover:border-dark-primary flex flex-col items-center text-center gap-gutter-xs transition-colors duration-state-change ease-state-change"
                  >
                    <span className="w-10 h-10 rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center justify-center">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        document_scanner
                      </span>
                    </span>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Scan Book Cover
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Auto-detect edges &amp; correct perspective
                    </span>
                  </button>

                  <label
                    htmlFor="cover-file-input"
                    className="cursor-pointer p-gutter-md rounded-md border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low hover:border-light-primary dark:hover:border-dark-primary flex flex-col items-center text-center gap-gutter-xs transition-colors duration-state-change ease-state-change"
                  >
                    <span className="w-10 h-10 rounded-full bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface inline-flex items-center justify-center">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        add_photo_alternate
                      </span>
                    </span>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      Upload from Device
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      JPG, JPEG, PNG, or WEBP
                    </span>
                  </label>
                </div>
              ) : null}

              <input
                ref={coverInputRef}
                id="cover-file-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleCoverFileSelect}
                className="hidden"
              />

              {/* METHOD 1: TAKE A PHOTO (CAMERA VIEWFINDER) */}
              {coverView === 'camera' ? (
                <div className="p-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-xs">
                      <span className="w-2.5 h-2.5 rounded-full bg-success inline-block" aria-hidden="true" />
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Device Camera · Front Cover Capture
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchCoverView('empty')}
                      className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="relative mx-auto w-full max-w-xs aspect-[3/4] rounded-md overflow-hidden border border-light-outline dark:border-dark-outline bg-dark-surface flex items-center justify-center">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`${cameraReady ? 'block' : 'hidden'} w-full h-full object-cover`}
                    />
                    {!cameraReady ? (
                      <CoverImagePreview
                        src={SAMPLE_COVER_URL}
                        alt="Camera viewfinder preview of book cover"
                        className="opacity-95"
                      />
                    ) : null}
                    <div className="pointer-events-none absolute inset-4 border border-dashed border-dark-on-surface/70 rounded" />
                    <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-gutter-sm py-0.5 rounded-full bg-dark-surface/80 text-dark-on-surface font-mono text-mono-sm whitespace-nowrap">
                      Center front cover in frame
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                    <Button variant="primary" size="lg" icon="camera" onClick={captureCameraPhoto}>
                      Capture Photo
                    </Button>
                  </div>
                </div>
              ) : null}

              {/* METHOD 2: SCAN BOOK COVER */}
              {coverView === 'scan' ? (
                <div className="p-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-xs">
                      <span
                        className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                        aria-hidden="true"
                      >
                        document_scanner
                      </span>
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        Smart Cover Scanner
                      </span>
                      <StatusChip tone="success" mono>
                        Boundaries detected
                      </StatusChip>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchCoverView('empty')}
                      className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
                    >
                      Cancel
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-center">
                    <div className="flex flex-col gap-gutter-xs">
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Camera preview · Edge detection
                      </span>
                      <div className="relative w-full max-w-[220px] aspect-[3/4] rounded-md overflow-hidden border border-light-outline dark:border-dark-outline bg-dark-surface mx-auto sm:mx-0">
                        <CoverImagePreview
                          src={SAMPLE_COVER_URL}
                          alt="Book cover inside scanner boundary frame"
                          className="-rotate-2 scale-95"
                        />
                        <div className="pointer-events-none absolute inset-3 border-2 border-light-primary dark:border-dark-primary rounded-sm bg-light-primary/10">
                          <span className="absolute -top-1 -left-1 w-3 h-3 bg-light-primary dark:bg-dark-primary rounded-full" />
                          <span className="absolute -top-1 -right-1 w-3 h-3 bg-light-primary dark:bg-dark-primary rounded-full" />
                          <span className="absolute -bottom-1 -left-1 w-3 h-3 bg-light-primary dark:bg-dark-primary rounded-full" />
                          <span className="absolute -bottom-1 -right-1 w-3 h-3 bg-light-primary dark:bg-dark-primary rounded-full" />
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-gutter-sm">
                      <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                        <input
                          type="checkbox"
                          checked={scanAutoCorrect}
                          onChange={(event) => setScanAutoCorrect(event.target.checked)}
                          className="rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                        />
                        <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                          Auto-crop &amp; perspective correction
                        </span>
                      </label>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Automatically flattens angled shots and trims desk background around the detected book cover edges.
                      </p>
                      <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                        <Button variant="primary" icon="crop" onClick={completeBookScan}>
                          Capture &amp; Crop Scan
                        </Button>
                        <Button variant="secondary" onClick={openCoverScanner}>
                          Retake Scan
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* COVER PREVIEW & CONFIRMATION PANEL */}
              {coverView === 'preview' ? (
                <div className="p-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col sm:flex-row items-start sm:items-center gap-gutter-md">
                  <div className="w-24 aspect-[3/4] rounded overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shrink-0">
                    <CoverImagePreview
                      src={coverImageSrc}
                      alt="Selected book front cover preview"
                    />
                  </div>
                  <div className="flex-1 flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <StatusChip tone={coverConfirmed ? 'success' : 'warning'} mono>
                        {coverConfirmed ? 'Confirmed ✓' : 'Review & Confirm'}
                      </StatusChip>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {coverSourceTag}
                      </span>
                    </div>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {coverFilename}
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      This cover photo will appear on Resource Discovery cards and the Resource Detail page.
                    </p>
                    <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-xs">
                      <button
                        type="button"
                        onClick={() => setCoverConfirmed(true)}
                        className={`inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded font-label text-label-sm ${
                          coverConfirmed
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container'
                        }`}
                      >
                        <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                          {coverConfirmed ? 'verified' : 'check_circle'}
                        </span>
                        {coverConfirmed ? 'Cover Confirmed' : 'Confirm Cover'}
                      </button>
                      <Button variant="secondary" size="sm" onClick={handleRetakeCover}>
                        Retake
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => coverInputRef.current?.click()}
                      >
                        Change Image
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="text-light-error dark:text-dark-error"
                        onClick={handleRemoveCover}
                      >
                        Remove Image
                      </Button>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
              <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={availableNow}
                  onChange={(event) => setAvailableNow(event.target.checked)}
                  className="rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  Available for borrowing immediately
                </span>
              </label>

              <Button type="submit" variant="primary" size="lg" className="w-full sm:w-auto">
                Publish Resource
              </Button>
            </div>
          </form>

          {publishedPhysical ? (
            <AlertBanner
              tone="success"
              message={
                publishedPhysical.withCover
                  ? `Physical resource "${publishedPhysical.resource.title}" staged locally with front-cover photo!`
                  : `Physical resource "${publishedPhysical.resource.title}" staged in the local campus catalog!`
              }
              action={
                <div className="flex items-center gap-gutter-sm">
                  <Link
                    to={`/resources/${publishedPhysical.resource.id}`}
                    className="font-label text-label-md underline whitespace-nowrap"
                  >
                    View Listing
                  </Link>
                  <Link
                    to="/discover"
                    className="font-label text-label-md underline whitespace-nowrap"
                  >
                    Catalog
                  </Link>
                </div>
              }
            />
          ) : null}
        </section>
      ) : (
        /* DIGITAL RESOURCE FORM */
        <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-xl flex flex-col gap-gutter-lg">
          {/* Upload State Preview Bar */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Upload state preview:
            </span>
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {[
                { id: 'progress', label: 'Uploading (68%)' },
                { id: 'ready', label: 'Ready' },
                { id: 'error', label: 'Upload Failure' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setUploadState(st.id)
                    if (st.id === 'error') {
                      setDigiFileMeta({
                        name: 'Large_Textbook_Scan.pdf',
                        sizeLabel: '31.4 MB',
                      })
                    } else {
                      setDigiFileMeta({
                        name: 'CS410_Concurrency_Guide.pdf',
                        sizeLabel: '6.8 MB',
                      })
                    }
                  }}
                  className={`px-gutter-sm py-gutter-xs rounded border font-label text-label-sm ${
                    uploadState === st.id
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-transparent'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {digiError ? <AlertBanner tone="error" message={digiError} /> : null}

          <form noValidate onSubmit={handlePublishDigital} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Document title
                </span>
                <input
                  type="text"
                  required
                  value={digiTitle}
                  onChange={(event) => setDigiTitle(event.target.value)}
                  placeholder="e.g., CS 410 Concurrency & Locks Study Guide"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Category
                  </span>
                  <select
                    value={digiCategory}
                    onChange={(event) => setDigiCategory(event.target.value)}
                    className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option>Study Notes (PDF)</option>
                    <option>Research Article</option>
                    <option>Digital Textbook</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Academic year
                  </span>
                  <select
                    value={digiYear}
                    onChange={(event) => setDigiYear(event.target.value)}
                    className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option>1st Year</option>
                    <option>2nd Year</option>
                    <option>3rd Year</option>
                    <option>4th Year</option>
                  </select>
                </label>
              </div>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Description
              </span>
              <textarea
                rows={2}
                required
                value={digiDescription}
                onChange={(event) => setDigiDescription(event.target.value)}
                placeholder="Summarize topics covered, course code, and exam relevance..."
                className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </label>

            {/* Drag-and-Drop PDF Upload Zone */}
            <div className="p-gutter-lg rounded-md border border-dashed border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col items-center text-center gap-gutter-sm">
              <span
                className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                cloud_upload
              </span>
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Drag and drop your PDF or document here
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                PDF, DOCX, or Markdown up to 25 MB
              </span>
              <label className="cursor-pointer px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span>Browse Files</span>
                <input
                  type="file"
                  accept=".pdf,.docx,.md"
                  onChange={handleDigitalFileSelect}
                  className="hidden"
                />
              </label>
            </div>

            {/* File Progress / Status Box */}
            <div
              className={`p-gutter-md rounded-md border flex flex-col gap-gutter-xs ${
                uploadState === 'ready'
                  ? 'bg-success-container text-on-success-container border-light-outline-variant dark:border-dark-outline-variant'
                  : uploadState === 'error'
                    ? 'bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border-light-error dark:border-dark-error'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="font-mono text-mono-md break-all">
                  {digiFileMeta.name} · {digiFileMeta.sizeLabel}
                </span>
                <span
                  className={`font-mono text-mono-sm tabular-nums ${
                    uploadState === 'ready'
                      ? 'text-on-success-container'
                      : uploadState === 'error'
                        ? 'text-light-error dark:text-dark-error'
                        : 'text-light-primary dark:text-dark-primary'
                  }`}
                >
                  {uploadState === 'ready'
                    ? 'Upload Complete ✓'
                    : uploadState === 'error'
                      ? 'Failed: Exceeds 25 MB limit'
                      : 'Uploading 68%'}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                <div
                  className={`h-2 rounded-full ${
                    uploadState === 'ready'
                      ? 'bg-success'
                      : uploadState === 'error'
                        ? 'bg-light-error dark:bg-dark-error'
                        : 'bg-light-primary dark:bg-dark-primary'
                  }`}
                  style={{ width: uploadState === 'progress' ? '68%' : '100%' }}
                />
              </div>
            </div>

            {/* Digital Access Permission */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Digital access permission
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {[
                  {
                    value: 'downloadable',
                    title: 'Downloadable',
                    desc: 'Verified students can download and use with AI Tutor.',
                  },
                  {
                    value: 'view-only',
                    title: 'View-only',
                    desc: 'Read in-browser only; file download is disabled.',
                  },
                ].map((opt) => {
                  const selected = digiPermission === opt.value
                  return (
                    <label
                      key={opt.value}
                      className={`p-gutter-md rounded-md border flex items-start gap-gutter-sm cursor-pointer ${
                        selected
                          ? 'border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container-low'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                      }`}
                    >
                      <input
                        type="radio"
                        name="digital-perm"
                        value={opt.value}
                        checked={selected}
                        onChange={() => setDigiPermission(opt.value)}
                        className="mt-1 text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                      />
                      <div className="flex flex-col">
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                          {opt.title}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {opt.desc}
                        </span>
                      </div>
                    </label>
                  )
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
              <Button
                variant="secondary"
                size="lg"
                className="flex-1 sm:flex-initial"
                onClick={() => setDigitalPreviewOpen(true)}
              >
                Preview
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="flex-1 sm:flex-initial"
              >
                Publish Resource
              </Button>
            </div>
          </form>

          {publishedDigital ? (
            <AlertBanner
              tone="success"
              message={`Digital resource "${publishedDigital.title}" staged locally for campus discovery!`}
              action={
                <div className="flex items-center gap-gutter-sm">
                  <Link
                    to={`/resources/${publishedDigital.id}`}
                    className="font-label text-label-md underline whitespace-nowrap"
                  >
                    View Listing
                  </Link>
                  <Link
                    to="/discover"
                    className="font-label text-label-md underline whitespace-nowrap"
                  >
                    Catalog
                  </Link>
                </div>
              }
            />
          ) : null}
        </section>
      )}

      {/* Digital Listing Preview Modal */}
      <Modal
        open={digitalPreviewOpen}
        onClose={() => setDigitalPreviewOpen(false)}
        title="Digital Resource Preview"
        subtitle={`${digiCategory} · ${digiYear}`}
        footer={
          <Button variant="primary" onClick={() => setDigitalPreviewOpen(false)}>
            Close Preview
          </Button>
        }
      >
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <StatusChip tone="primary" icon="picture_as_pdf">
              {digiPermission === 'downloadable' ? 'Downloadable PDF' : 'View-only PDF'}
            </StatusChip>
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {digiFileMeta.name} ({digiFileMeta.sizeLabel})
            </span>
          </div>
          <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            {digiTitle.trim() || 'CS 410 Concurrency & Locks Study Guide'}
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {digiDescription.trim() ||
              'Summary of topics covered, course code, and exam relevance.'}
          </p>
        </div>
      </Modal>
    </div>
  )
}
