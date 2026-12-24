import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { Modal } from '../../components/common/Modal'
import { StatusChip } from '../../components/common/StatusChip'
import { useAuth } from '../../routes/hooks/useAuth'
import { useToast } from '../../routes/hooks/useToast'
import {
  ACADEMIC_YEARS,
  DIGITAL_PERMISSIONS,
  DIGITAL_RESOURCE_TYPES,
  LENDING_DURATIONS,
  PHYSICAL_CONDITIONS,
  PHYSICAL_RESOURCE_TYPES,
  RESOURCE_DEPARTMENTS,
  VISIBILITY_OPTIONS,
  createDigitalResource,
  createPhysicalResource,
  formatFileSize,
  validateCoverImageFile,
  validatePdfDocumentFile,
  validateResourceFormFields,
} from '../../routes/services/resourceService'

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
        <span className="font-mono text-mono-sm">No Cover Selected</span>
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
  const { user, accessToken, refreshSession } = useAuth()
  const { showToast } = useToast()

  const defaultDepartment = RESOURCE_DEPARTMENTS.includes(user?.department)
    ? user.department
    : ''
  const defaultYear = ACADEMIC_YEARS.includes(user?.academicYear)
    ? user.academicYear
    : '3rd Year'

  const [activeType, setActiveType] = useState('physical')

  // Physical resource state
  const [physTitle, setPhysTitle] = useState('')
  const [physDepartment, setPhysDepartment] = useState(defaultDepartment)
  const [physSubject, setPhysSubject] = useState('')
  const [physAuthorName, setPhysAuthorName] = useState(user?.fullName || '')
  const [physCourseCode, setPhysCourseCode] = useState('')
  const [physEditionOrTerm, setPhysEditionOrTerm] = useState('')
  const [physDescription, setPhysDescription] = useState('')
  const [physCategory, setPhysCategory] = useState(PHYSICAL_RESOURCE_TYPES[0])
  const [physYear, setPhysYear] = useState(defaultYear)
  const [physCondition, setPhysCondition] = useState(PHYSICAL_CONDITIONS[0])
  const [physDuration, setPhysDuration] = useState(14)
  const [physVisibility, setPhysVisibility] = useState('campus')
  const [physIntegrityAccepted, setPhysIntegrityAccepted] = useState(false)
  const [availableNow, setAvailableNow] = useState(true)
  const [physErrors, setPhysErrors] = useState({})
  const [physSubmitError, setPhysSubmitError] = useState('')
  const [physSubmitting, setPhysSubmitting] = useState(false)
  const [publishedPhysical, setPublishedPhysical] = useState(null)

  // Book cover capture / scanner / upload state
  const [coverView, setCoverView] = useState('empty') // 'empty' | 'camera' | 'scan' | 'preview'
  const [coverSource, setCoverSource] = useState(null) // 'camera' | 'scan' | 'upload' | null
  const [coverConfirmed, setCoverConfirmed] = useState(false)
  const [coverFile, setCoverFile] = useState(null)
  const [coverPreviewUrl, setCoverPreviewUrl] = useState(null)
  const [coverSourceTag, setCoverSourceTag] = useState('')
  const [coverError, setCoverError] = useState('')
  const [scanAutoCorrect, setScanAutoCorrect] = useState(true)
  const [cameraReady, setCameraReady] = useState(false)
  const [cameraNotice, setCameraNotice] = useState('')

  const videoRef = useRef(null)
  const scanVideoRef = useRef(null)
  const streamRef = useRef(null)
  const coverInputRef = useRef(null)
  const coverPreviewUrlRef = useRef(null)

  // Digital resource state
  const [digiTitle, setDigiTitle] = useState('')
  const [digiCategory, setDigiCategory] = useState('Study Notes (PDF)')
  const [digiDepartment, setDigiDepartment] = useState(defaultDepartment)
  const [digiSubject, setDigiSubject] = useState('')
  const [digiAuthorName, setDigiAuthorName] = useState(user?.fullName || '')
  const [digiCourseCode, setDigiCourseCode] = useState('')
  const [digiEditionOrTerm, setDigiEditionOrTerm] = useState('')
  const [digiYear, setDigiYear] = useState(defaultYear)
  const [digiDescription, setDigiDescription] = useState('')
  const [digiVisibility, setDigiVisibility] = useState('campus')
  const [digiPermission, setDigiPermission] = useState('downloadable')
  const [digiIntegrityAccepted, setDigiIntegrityAccepted] = useState(false)
  const [digiFile, setDigiFile] = useState(null)
  const [digiFileError, setDigiFileError] = useState('')
  const [digiDragActive, setDigiDragActive] = useState(false)
  const [digiErrors, setDigiErrors] = useState({})
  const [digiSubmitError, setDigiSubmitError] = useState('')
  const [digiSubmitting, setDigiSubmitting] = useState(false)
  const [publishedDigital, setPublishedDigital] = useState(null)
  const [digitalPreviewOpen, setDigitalPreviewOpen] = useState(false)

  useEffect(() => {
    document.title = 'AccessHub — Share / Upload Resource'
  }, [])

  function revokeCoverPreview() {
    if (coverPreviewUrlRef.current) {
      URL.revokeObjectURL(coverPreviewUrlRef.current)
      coverPreviewUrlRef.current = null
    }
    setCoverPreviewUrl(null)
  }

  function stopCameraStream() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop())
      streamRef.current = null
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
    if (scanVideoRef.current) {
      scanVideoRef.current.srcObject = null
    }
    setCameraReady(false)
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
      if (coverPreviewUrlRef.current) {
        URL.revokeObjectURL(coverPreviewUrlRef.current)
        coverPreviewUrlRef.current = null
      }
    }
  }, [])

  async function startDeviceCamera(targetVideoRef) {
    setCameraNotice('')
    setCameraReady(false)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraNotice(
        'Camera capture is not supported in this browser. Please upload a cover image from your device instead.',
      )
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      })
      streamRef.current = stream
      if (targetVideoRef.current) {
        targetVideoRef.current.srcObject = stream
      }
      setCameraReady(true)
    } catch {
      setCameraReady(false)
      setCameraNotice(
        'Unable to access device camera (permission denied or no camera connected). You can upload an image from your device instead.',
      )
    }
  }

  function switchCoverView(nextView) {
    if (nextView !== 'camera' && nextView !== 'scan') {
      stopCameraStream()
    }
    setCoverView(nextView)
  }

  async function openCameraCapture() {
    setCoverError('')
    stopCameraStream()
    setCoverView('camera')
    await startDeviceCamera(videoRef)
  }

  async function openCoverScanner() {
    setCoverError('')
    stopCameraStream()
    setCoverView('scan')
    await startDeviceCamera(scanVideoRef)
  }

  function setStagedCoverFile(file, source, tagPrefix) {
    const validation = validateCoverImageFile(file)
    if (!validation.valid) {
      setCoverError(validation.message)
      return false
    }

    revokeCoverPreview()
    const nextUrl = URL.createObjectURL(file)
    coverPreviewUrlRef.current = nextUrl
    setCoverPreviewUrl(nextUrl)
    setCoverFile(file)
    setCoverSource(source)
    setCoverConfirmed(false)
    setCoverSourceTag(`${tagPrefix} · ${formatFileSize(file.size)}`)
    switchCoverView('preview')
    return true
  }

  function captureFromVideoElement(targetVideoRef, { source, filename, tagPrefix }) {
    const videoEl = targetVideoRef.current
    if (!cameraReady || !videoEl || videoEl.videoWidth <= 0) {
      setCoverError(
        'Live camera feed is not ready. Please grant camera access or upload a cover image from your device.',
      )
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = videoEl.videoWidth
    canvas.height = videoEl.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setCoverError('Unable to capture frame from camera.')
      return
    }

    ctx.drawImage(videoEl, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCoverError('Failed to encode captured camera image.')
          return
        }
        const capturedFile = new File([blob], filename, { type: 'image/jpeg' })
        stopCameraStream()
        setStagedCoverFile(capturedFile, source, tagPrefix)
      },
      'image/jpeg',
      0.9,
    )
  }

  function handleCoverFileSelect(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setCoverError('')
    setStagedCoverFile(file, 'upload', 'Uploaded')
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
    setCoverFile(null)
    setCoverSource(null)
    setCoverConfirmed(false)
    setCoverSourceTag('')
    setCoverError('')
    setCameraNotice('')
    revokeCoverPreview()
    if (coverInputRef.current) coverInputRef.current.value = ''
    switchCoverView('empty')
  }

  async function handlePublishPhysical(event) {
    event.preventDefault()
    if (physSubmitting) return

    setPhysSubmitError('')
    setPublishedPhysical(null)

    const validationErrors = validateResourceFormFields('physical', {
      title: physTitle,
      description: physDescription,
      resourceType: physCategory,
      department: physDepartment,
      subject: physSubject,
      courseCode: physCourseCode,
      academicYear: physYear,
      authorName: physAuthorName,
      editionOrTerm: physEditionOrTerm,
      visibility: physVisibility,
      integrityAccepted: physIntegrityAccepted,
      condition: physCondition,
      lendingDurationDays: physDuration,
    })

    if (coverFile) {
      const coverCheck = validateCoverImageFile(coverFile)
      if (!coverCheck.valid) {
        setCoverError(coverCheck.message)
        setPhysErrors(validationErrors)
        return
      }
    }

    setPhysErrors(validationErrors)
    if (Object.keys(validationErrors).length > 0) {
      return
    }

    setPhysSubmitting(true)
    try {
      const result = await createPhysicalResource({
        payload: {
          title: physTitle,
          description: physDescription,
          resourceType: physCategory,
          department: physDepartment,
          subject: physSubject,
          courseCode: physCourseCode,
          academicYear: physYear,
          authorName: physAuthorName,
          editionOrTerm: physEditionOrTerm,
          visibility: physVisibility,
          integrityAccepted: physIntegrityAccepted,
          condition: physCondition,
          lendingDurationDays: physDuration,
          availableImmediately: availableNow,
        },
        coverFile,
        accessToken,
        refreshSession,
      })

      if (!result.ok || !result.resource) {
        if (result.errors && Object.keys(result.errors).length > 0) {
          setPhysErrors(result.errors)
          if (result.errors.coverImage) {
            setCoverError(result.errors.coverImage)
          }
        }
        if ([413, 415].includes(result.status)) {
          setCoverError(result.message)
        }
        setPhysSubmitError(
          result.message || 'Unable to publish physical resource. Please check the form.',
        )
        return
      }

      if (coverFile && !coverConfirmed) {
        setCoverConfirmed(true)
      }
      setPublishedPhysical({
        resource: result.resource,
        withCover: Boolean(result.resource.coverImage),
      })
      showToast(`"${result.resource.title}" published to campus catalog.`, {
        tone: 'success',
      })
    } finally {
      setPhysSubmitting(false)
    }
  }

  function handleDigitalFileSelect(file) {
    setDigiFileError('')
    setDigiSubmitError('')
    setPublishedDigital(null)

    const validation = validatePdfDocumentFile(file)
    if (!validation.valid) {
      setDigiFile(null)
      setDigiFileError(validation.message)
      return
    }

    setDigiFile(file)
  }

  async function handlePublishDigital(event) {
    event.preventDefault()
    if (digiSubmitting) return

    setDigiSubmitError('')
    setPublishedDigital(null)

    const validationErrors = validateResourceFormFields('digital', {
      title: digiTitle,
      description: digiDescription,
      resourceType: digiCategory,
      department: digiDepartment,
      subject: digiSubject,
      courseCode: digiCourseCode,
      academicYear: digiYear,
      authorName: digiAuthorName,
      editionOrTerm: digiEditionOrTerm,
      visibility: digiVisibility,
      accessPermission: digiPermission,
      integrityAccepted: digiIntegrityAccepted,
    })

    const fileValidation = validatePdfDocumentFile(digiFile)
    if (!fileValidation.valid) {
      setDigiFileError(fileValidation.message)
    } else {
      setDigiFileError('')
    }

    setDigiErrors(validationErrors)
    if (!fileValidation.valid || Object.keys(validationErrors).length > 0) {
      return
    }

    setDigiSubmitting(true)
    try {
      const result = await createDigitalResource({
        payload: {
          title: digiTitle,
          description: digiDescription,
          resourceType: digiCategory,
          department: digiDepartment,
          subject: digiSubject,
          courseCode: digiCourseCode,
          academicYear: digiYear,
          authorName: digiAuthorName,
          editionOrTerm: digiEditionOrTerm,
          visibility: digiVisibility,
          accessPermission: digiPermission,
          integrityAccepted: digiIntegrityAccepted,
        },
        documentFile: digiFile,
        accessToken,
        refreshSession,
      })

      if (!result.ok || !result.resource) {
        if (result.errors && Object.keys(result.errors).length > 0) {
          setDigiErrors(result.errors)
          if (result.errors.document) {
            setDigiFileError(result.errors.document)
          }
        }
        if ([413, 415].includes(result.status)) {
          setDigiFileError(result.message)
        }
        setDigiSubmitError(
          result.message || 'Unable to publish digital resource. Please check the form.',
        )
        return
      }

      setPublishedDigital(result.resource)
      showToast(`"${result.resource.title}" published to campus catalog.`, {
        tone: 'success',
      })
    } finally {
      setDigiSubmitting(false)
    }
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
              Lend a physical textbook or handwritten notebook with an optional cover photo, or publish a digital PDF with custom access permissions.
            </p>
          </div>

          {/* Resource Type Tabs */}
          <div
            role="tablist"
            aria-label="Resource format"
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
          {physSubmitError ? (
            <AlertBanner
              tone="error"
              message={physSubmitError}
              onDismiss={() => setPhysSubmitError('')}
            />
          ) : null}

          <form noValidate onSubmit={handlePublishPhysical} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Resource title <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={physTitle}
                  onChange={(event) => {
                    setPhysTitle(event.target.value)
                    if (physErrors.title) setPhysErrors((prev) => ({ ...prev, title: '' }))
                  }}
                  placeholder="e.g., Introduction to Algorithms (4th Ed.)"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {physErrors.title ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {physErrors.title}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Author / Instructor <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={physAuthorName}
                  onChange={(event) => {
                    setPhysAuthorName(event.target.value)
                    if (physErrors.authorName) {
                      setPhysErrors((prev) => ({ ...prev, authorName: '' }))
                    }
                  }}
                  placeholder="e.g., Thomas H. Cormen or contributor name"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {physErrors.authorName ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {physErrors.authorName}
                  </span>
                ) : null}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Department <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={physDepartment}
                  onChange={(event) => {
                    setPhysDepartment(event.target.value)
                    if (physErrors.department) {
                      setPhysErrors((prev) => ({ ...prev, department: '' }))
                    }
                  }}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="">Select department...</option>
                  {RESOURCE_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
                {physErrors.department ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {physErrors.department}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Subject <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={physSubject}
                  onChange={(event) => {
                    setPhysSubject(event.target.value)
                    if (physErrors.subject) setPhysErrors((prev) => ({ ...prev, subject: '' }))
                  }}
                  placeholder="e.g., Algorithms"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
                {physErrors.subject ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {physErrors.subject}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Course code
                </span>
                <input
                  type="text"
                  value={physCourseCode}
                  onChange={(event) => {
                    setPhysCourseCode(event.target.value)
                    if (physErrors.courseCode) {
                      setPhysErrors((prev) => ({ ...prev, courseCode: '' }))
                    }
                  }}
                  placeholder="e.g., CS 301"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                />
                {physErrors.courseCode ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {physErrors.courseCode}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Edition / Term
                </span>
                <input
                  type="text"
                  value={physEditionOrTerm}
                  onChange={(event) => {
                    setPhysEditionOrTerm(event.target.value)
                    if (physErrors.editionOrTerm) {
                      setPhysErrors((prev) => ({ ...prev, editionOrTerm: '' }))
                    }
                  }}
                  placeholder="e.g., 4th Ed. Hardcover"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
                {physErrors.editionOrTerm ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {physErrors.editionOrTerm}
                  </span>
                ) : null}
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Description &amp; pickup details <span className="text-light-error dark:text-dark-error">*</span>
              </span>
              <textarea
                rows={3}
                required
                value={physDescription}
                onChange={(event) => {
                  setPhysDescription(event.target.value)
                  if (physErrors.description) {
                    setPhysErrors((prev) => ({ ...prev, description: '' }))
                  }
                }}
                placeholder="Describe annotations, missing pages if any, and preferred campus pickup spot (at least 10 characters)..."
                className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              {physErrors.description ? (
                <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {physErrors.description}
                </span>
              ) : null}
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Resource type <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={physCategory}
                  onChange={(event) => setPhysCategory(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {PHYSICAL_RESOURCE_TYPES.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {typeOption}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Academic year <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={physYear}
                  onChange={(event) => setPhysYear(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {ACADEMIC_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Condition <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={physCondition}
                  onChange={(event) => setPhysCondition(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {PHYSICAL_CONDITIONS.map((cond) => (
                    <option key={cond} value={cond}>
                      {cond}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Lending duration <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={physDuration}
                  onChange={(event) => setPhysDuration(Number.parseInt(event.target.value, 10))}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {LENDING_DURATIONS.map((days) => (
                    <option key={days} value={days}>
                      {days} days
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Visibility
                </span>
                <select
                  value={physVisibility}
                  onChange={(event) => setPhysVisibility(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* BOOK COVER CAPTURE & UPLOAD (OPTIONAL) */}
            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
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
                    disabled={physSubmitting}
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
                    disabled={physSubmitting}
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
                      Align cover within guided camera frame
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
                disabled={physSubmitting}
                onChange={handleCoverFileSelect}
                className="hidden"
              />

              {/* METHOD 1: TAKE A PHOTO (CAMERA VIEWFINDER) */}
              {coverView === 'camera' ? (
                <div className="p-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-xs">
                      <span
                        className={`w-2.5 h-2.5 rounded-full inline-block ${
                          cameraReady ? 'bg-success' : 'bg-warning'
                        }`}
                        aria-hidden="true"
                      />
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

                  {cameraNotice ? <AlertBanner tone="warning" message={cameraNotice} /> : null}

                  <div className="relative mx-auto w-full max-w-xs aspect-[3/4] rounded-md overflow-hidden border border-light-outline dark:border-dark-outline bg-dark-surface flex items-center justify-center">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`${cameraReady ? 'block' : 'hidden'} w-full h-full object-cover`}
                    />
                    {!cameraReady ? (
                      <div className="p-gutter-md flex flex-col items-center gap-gutter-xs text-center text-dark-on-surface-variant">
                        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                          videocam_off
                        </span>
                        <span className="font-body text-body-sm">
                          Camera stream unavailable
                        </span>
                      </div>
                    ) : null}
                    <div className="pointer-events-none absolute inset-4 border border-dashed border-dark-on-surface/70 rounded" />
                    <span className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-gutter-sm py-0.5 rounded-full bg-dark-surface/80 text-dark-on-surface font-mono text-mono-sm whitespace-nowrap">
                      Center front cover in frame
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
                    <Button
                      variant="primary"
                      size="lg"
                      icon="camera"
                      disabled={!cameraReady}
                      onClick={() =>
                        captureFromVideoElement(videoRef, {
                          source: 'camera',
                          filename: 'captured_book_cover.jpg',
                          tagPrefix: 'Camera Photo',
                        })
                      }
                    >
                      Capture Photo
                    </Button>
                    <Button
                      variant="secondary"
                      size="lg"
                      onClick={() => coverInputRef.current?.click()}
                    >
                      Upload From Device
                    </Button>
                  </div>
                </div>
              ) : null}

              {/* METHOD 2: GUIDED COVER SCANNER */}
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
                        Guided Cover Frame
                      </span>
                      <StatusChip tone={cameraReady ? 'success' : 'neutral'} mono>
                        {cameraReady ? 'Camera Ready' : 'Waiting for Camera'}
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

                  {cameraNotice ? <AlertBanner tone="warning" message={cameraNotice} /> : null}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-center">
                    <div className="relative w-full max-w-[220px] aspect-[3/4] rounded-md overflow-hidden border border-light-outline dark:border-dark-outline bg-dark-surface mx-auto sm:mx-0 flex items-center justify-center">
                      <video
                        ref={scanVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className={`${cameraReady ? 'block' : 'hidden'} w-full h-full object-cover`}
                      />
                      {!cameraReady ? (
                        <div className="p-gutter-md flex flex-col items-center gap-gutter-xs text-center text-dark-on-surface-variant">
                          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                            document_scanner
                          </span>
                          <span className="font-body text-body-sm">
                            Camera stream unavailable
                          </span>
                        </div>
                      ) : null}
                      <div className="pointer-events-none absolute inset-3 border-2 border-light-primary dark:border-dark-primary rounded-sm bg-light-primary/10" />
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
                          Show alignment frame guide
                        </span>
                      </label>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Align all four corners of the book cover inside the frame before capturing.
                      </p>
                      <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                        <Button
                          variant="primary"
                          icon="crop"
                          disabled={!cameraReady}
                          onClick={() =>
                            captureFromVideoElement(scanVideoRef, {
                              source: 'scan',
                              filename: 'scanned_book_cover.jpg',
                              tagPrefix: 'Scanned Frame',
                            })
                          }
                        >
                          Capture Cover Frame
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => coverInputRef.current?.click()}
                        >
                          Upload Image Instead
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* COVER PREVIEW & CONFIRMATION PANEL */}
              {coverView === 'preview' && coverFile ? (
                <div className="p-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col sm:flex-row items-start sm:items-center gap-gutter-md">
                  <div className="w-24 aspect-[3/4] rounded overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container shrink-0">
                    <CoverImagePreview
                      src={coverPreviewUrl}
                      alt="Selected book front cover preview"
                    />
                  </div>
                  <div className="flex-1 flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <StatusChip tone={coverConfirmed ? 'success' : 'primary'} mono>
                        {coverConfirmed ? 'Ready for Upload ✓' : 'Selected'}
                      </StatusChip>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {coverSourceTag}
                      </span>
                    </div>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {coverFile.name}
                    </span>
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      This cover photo will be uploaded alongside your resource listing.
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
                      {coverSource === 'camera' || coverSource === 'scan' ? (
                        <Button variant="secondary" size="sm" onClick={handleRetakeCover}>
                          Retake
                        </Button>
                      ) : null}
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

            <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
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

              <label className="inline-flex items-start gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={physIntegrityAccepted}
                  onChange={(event) => {
                    setPhysIntegrityAccepted(event.target.checked)
                    if (physErrors.integrityAccepted) {
                      setPhysErrors((prev) => ({ ...prev, integrityAccepted: '' }))
                    }
                  }}
                  className="mt-1 rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  I confirm this material complies with institutional academic integrity guidelines and I have permission to lend it.
                </span>
              </label>
              {physErrors.integrityAccepted ? (
                <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {physErrors.integrityAccepted}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-gutter-md pt-gutter-sm">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={physSubmitting}
                className="w-full sm:w-auto"
              >
                {physSubmitting ? 'Publishing...' : 'Publish Resource'}
              </Button>
            </div>
          </form>

          {publishedPhysical ? (
            <AlertBanner
              tone="success"
              message={
                publishedPhysical.withCover
                  ? `Physical resource "${publishedPhysical.resource.title}" published with front-cover photo!`
                  : `Physical resource "${publishedPhysical.resource.title}" published to the campus catalog!`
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
          {digiSubmitError ? (
            <AlertBanner
              tone="error"
              message={digiSubmitError}
              onDismiss={() => setDigiSubmitError('')}
            />
          ) : null}

          <form noValidate onSubmit={handlePublishDigital} className="flex flex-col gap-gutter-md">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Document title <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={digiTitle}
                  onChange={(event) => {
                    setDigiTitle(event.target.value)
                    if (digiErrors.title) setDigiErrors((prev) => ({ ...prev, title: '' }))
                  }}
                  placeholder="e.g., CS 410 Concurrency & Locks Study Guide"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {digiErrors.title ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {digiErrors.title}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Author / Instructor <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={digiAuthorName}
                  onChange={(event) => {
                    setDigiAuthorName(event.target.value)
                    if (digiErrors.authorName) {
                      setDigiErrors((prev) => ({ ...prev, authorName: '' }))
                    }
                  }}
                  placeholder="e.g., Contributor or lecturer name"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {digiErrors.authorName ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {digiErrors.authorName}
                  </span>
                ) : null}
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Resource type <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={digiCategory}
                  onChange={(event) => setDigiCategory(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {DIGITAL_RESOURCE_TYPES.map((typeOption) => (
                    <option key={typeOption} value={typeOption}>
                      {typeOption}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Department <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={digiDepartment}
                  onChange={(event) => {
                    setDigiDepartment(event.target.value)
                    if (digiErrors.department) {
                      setDigiErrors((prev) => ({ ...prev, department: '' }))
                    }
                  }}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  <option value="">Select department...</option>
                  {RESOURCE_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
                {digiErrors.department ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {digiErrors.department}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Subject <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  type="text"
                  required
                  value={digiSubject}
                  onChange={(event) => {
                    setDigiSubject(event.target.value)
                    if (digiErrors.subject) setDigiErrors((prev) => ({ ...prev, subject: '' }))
                  }}
                  placeholder="e.g., Operating Systems"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
                {digiErrors.subject ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {digiErrors.subject}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Academic year <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  value={digiYear}
                  onChange={(event) => setDigiYear(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {ACADEMIC_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Course code
                </span>
                <input
                  type="text"
                  value={digiCourseCode}
                  onChange={(event) => {
                    setDigiCourseCode(event.target.value)
                    if (digiErrors.courseCode) {
                      setDigiErrors((prev) => ({ ...prev, courseCode: '' }))
                    }
                  }}
                  placeholder="e.g., CS 410"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Term / Edition
                </span>
                <input
                  type="text"
                  value={digiEditionOrTerm}
                  onChange={(event) => {
                    setDigiEditionOrTerm(event.target.value)
                    if (digiErrors.editionOrTerm) {
                      setDigiErrors((prev) => ({ ...prev, editionOrTerm: '' }))
                    }
                  }}
                  placeholder="e.g., Fall 2026"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Visibility
                </span>
                <select
                  value={digiVisibility}
                  onChange={(event) => setDigiVisibility(event.target.value)}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {VISIBILITY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Description <span className="text-light-error dark:text-dark-error">*</span>
              </span>
              <textarea
                rows={2}
                required
                value={digiDescription}
                onChange={(event) => {
                  setDigiDescription(event.target.value)
                  if (digiErrors.description) {
                    setDigiErrors((prev) => ({ ...prev, description: '' }))
                  }
                }}
                placeholder="Summarize topics covered, course code, and exam relevance (at least 10 characters)..."
                className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              {digiErrors.description ? (
                <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {digiErrors.description}
                </span>
              ) : null}
            </label>

            {/* Drag-and-Drop PDF Upload Zone */}
            <div
              onDragOver={(event) => {
                event.preventDefault()
                if (!digiSubmitting) setDigiDragActive(true)
              }}
              onDragLeave={(event) => {
                event.preventDefault()
                setDigiDragActive(false)
              }}
              onDrop={(event) => {
                event.preventDefault()
                setDigiDragActive(false)
                if (digiSubmitting) return
                const dropped = event.dataTransfer?.files?.[0]
                if (dropped) handleDigitalFileSelect(dropped)
              }}
              className={`p-gutter-lg rounded-md border border-dashed bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col items-center text-center gap-gutter-sm transition-colors duration-state-change ease-state-change ${
                digiDragActive
                  ? 'border-light-primary dark:border-dark-primary'
                  : 'border-light-outline dark:border-dark-outline'
              }`}
            >
              <span
                className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                cloud_upload
              </span>
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Drag and drop your PDF document here
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                PDF only · Max 25 MB
              </span>
              <label className="cursor-pointer px-gutter-md py-gutter-xs rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                <span>Browse PDF Files</span>
                <input
                  type="file"
                  accept=".pdf,application/pdf"
                  disabled={digiSubmitting}
                  onChange={(event) => {
                    const selected = event.target.files?.[0]
                    event.target.value = ''
                    if (selected) handleDigitalFileSelect(selected)
                  }}
                  className="hidden"
                />
              </label>
            </div>

            {digiFileError ? (
              <AlertBanner
                tone="error"
                message={digiFileError}
                onDismiss={() => setDigiFileError('')}
              />
            ) : null}

            {/* Selected PDF Status Box */}
            {digiFile ? (
              <div className="p-gutter-md rounded-md border bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
                <div className="flex flex-col min-w-0">
                  <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface break-all">
                    {digiFile.name}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {formatFileSize(digiFile.size)} · PDF
                  </span>
                </div>
                <div className="flex items-center gap-gutter-xs shrink-0">
                  <StatusChip tone="primary" mono>
                    {digiSubmitting ? 'Uploading...' : 'Ready'}
                  </StatusChip>
                  <button
                    type="button"
                    disabled={digiSubmitting}
                    onClick={() => setDigiFile(null)}
                    aria-label="Remove selected PDF"
                    className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      close
                    </span>
                  </button>
                </div>
              </div>
            ) : null}

            {/* Digital Access Permission */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Digital access permission
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                {DIGITAL_PERMISSIONS.map((opt) => {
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

            <div className="flex flex-col gap-gutter-xs">
              <label className="inline-flex items-start gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={digiIntegrityAccepted}
                  onChange={(event) => {
                    setDigiIntegrityAccepted(event.target.checked)
                    if (digiErrors.integrityAccepted) {
                      setDigiErrors((prev) => ({ ...prev, integrityAccepted: '' }))
                    }
                  }}
                  className="mt-1 rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  I confirm this PDF complies with institutional academic integrity guidelines and I have permission to share it.
                </span>
              </label>
              {digiErrors.integrityAccepted ? (
                <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {digiErrors.integrityAccepted}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
              <Button
                variant="secondary"
                size="lg"
                disabled={digiSubmitting}
                className="flex-1 sm:flex-initial"
                onClick={() => setDigitalPreviewOpen(true)}
              >
                Preview
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                disabled={digiSubmitting}
                className="flex-1 sm:flex-initial"
              >
                {digiSubmitting ? 'Publishing...' : 'Publish Resource'}
              </Button>
            </div>
          </form>

          {publishedDigital ? (
            <AlertBanner
              tone="success"
              message={`Digital resource "${publishedDigital.title}" published to campus discovery!`}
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
              {digiFile ? `${digiFile.name} (${formatFileSize(digiFile.size)})` : 'No PDF selected'}
            </span>
          </div>
          <h3 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
            {digiTitle.trim() || 'Untitled Digital Resource'}
          </h3>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {digiDescription.trim() || 'No description entered yet.'}
          </p>
        </div>
      </Modal>
    </div>
  )
}
