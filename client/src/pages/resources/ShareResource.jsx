import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { StatusChip } from '../../components/common/StatusChip'
import { useAuth } from '../../routes/hooks/useAuth'
import { useToast } from '../../routes/hooks/useToast'
import {
  ACADEMIC_YEARS,
  DIGITAL_PERMISSIONS,
  RESOURCE_DEPARTMENTS,
  VISIBILITY_OPTIONS,
  createDigitalResource,
  formatFileSize,
  validatePdfDocumentFile,
  validateResourceFormFields,
} from '../../routes/services/resourceService'

const RESOURCE_TYPE_OPTIONS = [
  { value: 'Notes', icon: 'edit_note' },
  { value: 'Textbook', icon: 'menu_book' },
  { value: 'Question Paper', icon: 'quiz' },
  { value: 'Reference Material', icon: 'library_books' },
]

export default function ShareResource() {
  const { user, accessToken, refreshSession } = useAuth()
  const { showToast } = useToast()

  const defaultDepartment = RESOURCE_DEPARTMENTS.includes(user?.department)
    ? user.department
    : ''
  const defaultYear = ACADEMIC_YEARS.includes(user?.academicYear)
    ? user.academicYear
    : '3rd Year'

  const [dragActive, setDragActive] = useState(false)
  const [documentFile, setDocumentFile] = useState(null)

  const [resourceType, setResourceType] = useState('Notes')
  const [title, setTitle] = useState('')
  const [department, setDepartment] = useState(defaultDepartment)
  const [subject, setSubject] = useState('')
  const [authorName, setAuthorName] = useState(user?.fullName || '')
  const [courseCode, setCourseCode] = useState('')
  const [academicYear, setAcademicYear] = useState(defaultYear)
  const [editionOrTerm, setEditionOrTerm] = useState('')
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState('campus')
  const [accessPermission, setAccessPermission] = useState('downloadable')
  const [integrityAccepted, setIntegrityAccepted] = useState(false)

  const [errors, setErrors] = useState({})
  const [fileError, setFileError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [publishedResource, setPublishedResource] = useState(null)

  useEffect(() => {
    document.title = 'AccessHub — Share a Resource'
  }, [])

  function resetForm() {
    setDocumentFile(null)
    setResourceType('Notes')
    setTitle('')
    setDepartment(defaultDepartment)
    setSubject('')
    setAuthorName(user?.fullName || '')
    setCourseCode('')
    setAcademicYear(defaultYear)
    setEditionOrTerm('')
    setDescription('')
    setVisibility('campus')
    setAccessPermission('downloadable')
    setIntegrityAccepted(false)
    setErrors({})
    setFileError('')
    setSubmitError('')
    setPublishedResource(null)
  }

  function handlePdfSelected(file) {
    setFileError('')
    setSubmitError('')
    setPublishedResource(null)

    const validation = validatePdfDocumentFile(file)
    if (!validation.valid) {
      setDocumentFile(null)
      setFileError(validation.message)
      return
    }

    setDocumentFile(file)
  }

  async function handlePublish(event) {
    event.preventDefault()
    if (isSubmitting) return

    setSubmitError('')
    setPublishedResource(null)

    const nextErrors = validateResourceFormFields('digital', {
      title,
      description,
      resourceType,
      department,
      subject,
      courseCode,
      academicYear,
      authorName,
      editionOrTerm,
      visibility,
      accessPermission,
      integrityAccepted,
    })

    const fileValidation = validatePdfDocumentFile(documentFile)
    if (!fileValidation.valid) {
      setFileError(fileValidation.message)
    } else {
      setFileError('')
    }

    setErrors(nextErrors)
    if (!fileValidation.valid || Object.keys(nextErrors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      const result = await createDigitalResource({
        payload: {
          title,
          description,
          resourceType,
          department,
          subject,
          courseCode,
          academicYear,
          authorName,
          editionOrTerm,
          visibility,
          accessPermission,
          integrityAccepted,
        },
        documentFile,
        accessToken,
        refreshSession,
      })

      if (!result.ok || !result.resource) {
        if (result.errors && Object.keys(result.errors).length > 0) {
          setErrors(result.errors)
          if (result.errors.document) {
            setFileError(result.errors.document)
          }
        }
        if (result.code && result.status >= 400 && result.status < 500 && result.errors?.document === undefined && [413, 415].includes(result.status)) {
          setFileError(result.message)
        }
        setSubmitError(result.message || 'Unable to publish resource. Please review the form.')
        return
      }

      setPublishedResource(result.resource)
      showToast(`"${result.resource.title}" published to campus catalog.`, {
        tone: 'success',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const visibilityLabel =
    VISIBILITY_OPTIONS.find((item) => item.value === visibility)?.label || 'Campus-wide'
  const permissionLabel =
    DIGITAL_PERMISSIONS.find((item) => item.value === accessPermission)?.title || 'Downloadable'

  return (
    <>
      {/* Page Header & Route Navigation */}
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
            to="/share/upload"
            className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              photo_camera
            </span>
            <span>Physical Resource &amp; Cover Upload</span>
          </Link>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Share a Resource
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
            Upload a verified academic PDF, configure visibility and sharing permissions, and publish it directly to the campus catalog.
          </p>
        </div>
      </div>

      {/* Two-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column: Upload Area & Metadata Form */}
        <section
          aria-label="Resource upload and details"
          className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg"
        >
          {submitError ? (
            <AlertBanner
              tone="error"
              message={submitError}
              onDismiss={() => setSubmitError('')}
            />
          ) : null}

          <form noValidate onSubmit={handlePublish} className="flex flex-col gap-gutter-lg">
            {/* 1. PDF Drag-and-Drop Upload Area */}
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  PDF Document <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  PDF only · Max 25 MB
                </span>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(event) => {
                  event.preventDefault()
                  if (!isSubmitting) setDragActive(true)
                }}
                onDragLeave={(event) => {
                  event.preventDefault()
                  setDragActive(false)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  setDragActive(false)
                  if (isSubmitting) return
                  const dropped = event.dataTransfer?.files?.[0]
                  if (dropped) handlePdfSelected(dropped)
                }}
                className={`p-gutter-lg rounded-md border border-dashed bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col items-center text-center gap-gutter-sm transition-colors duration-state-change ease-state-change ${
                  dragActive
                    ? 'border-light-primary dark:border-dark-primary'
                    : 'border-light-outline dark:border-dark-outline'
                }`}
              >
                <span className="w-11 h-11 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    picture_as_pdf
                  </span>
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Drag and drop your PDF file here
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Textbooks, lecture notes, past question papers, or reference guides
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-gutter-sm pt-gutter-xs">
                  <label className="cursor-pointer inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-md transition-colors duration-state-change ease-state-change">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      upload_file
                    </span>
                    <span>Select PDF File</span>
                    <input
                      id="pdf-file-input"
                      type="file"
                      accept=".pdf,application/pdf"
                      disabled={isSubmitting}
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (file) handlePdfSelected(file)
                        event.target.value = ''
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {fileError ? (
                <AlertBanner
                  tone="error"
                  message={fileError}
                  onDismiss={() => setFileError('')}
                />
              ) : null}

              {/* Selected File Status */}
              {documentFile ? (
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span className="w-9 h-9 rounded bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                          description
                        </span>
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface break-all">
                          {documentFile.name}
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {formatFileSize(documentFile.size)} · PDF
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <StatusChip
                        tone={
                          isSubmitting
                            ? 'primary'
                            : publishedResource
                              ? 'success'
                              : 'primary'
                        }
                        mono
                      >
                        {isSubmitting
                          ? 'Uploading...'
                          : publishedResource
                            ? 'Published ✓'
                            : 'Ready to Upload'}
                      </StatusChip>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => {
                          setDocumentFile(null)
                          setFileError('')
                        }}
                        aria-label="Remove selected file"
                        className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </div>
                  </div>
                  {isSubmitting ? (
                    <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                      <div className="h-2 w-2/3 rounded-full bg-light-primary dark:bg-dark-primary animate-pulse" />
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>

            {/* 2. Resource Type Selection */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Resource type <span className="text-light-error dark:text-dark-error">*</span>
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm" role="radiogroup" aria-label="Resource type">
                {RESOURCE_TYPE_OPTIONS.map((option) => {
                  const selected = resourceType === option.value
                  return (
                    <label
                      key={option.value}
                      className={`p-gutter-sm rounded-md border flex flex-col gap-gutter-xs cursor-pointer ${
                        selected
                          ? 'border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container-low'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`material-symbols-outlined text-title-md ${
                            selected
                              ? 'text-light-primary dark:text-dark-primary'
                              : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                          aria-hidden="true"
                        >
                          {option.icon}
                        </span>
                        <input
                          type="radio"
                          name="resource-type"
                          value={option.value}
                          checked={selected}
                          onChange={() => setResourceType(option.value)}
                          className="text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                        />
                      </div>
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        {option.value}
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>

            {/* 3. Core Metadata Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs sm:col-span-2">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Resource title <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  id="input-title"
                  type="text"
                  required
                  value={title}
                  onChange={(event) => {
                    setTitle(event.target.value)
                    if (errors.title) setErrors((prev) => ({ ...prev, title: '' }))
                  }}
                  placeholder="e.g., CS 301 Dynamic Programming & Graph Algorithms Notes"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {errors.title ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.title}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Department <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  id="input-department"
                  value={department}
                  onChange={(event) => {
                    setDepartment(event.target.value)
                    if (errors.department) setErrors((prev) => ({ ...prev, department: '' }))
                  }}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                >
                  <option value="">Select department...</option>
                  {RESOURCE_DEPARTMENTS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
                {errors.department ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.department}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Subject <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  id="input-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(event) => {
                    setSubject(event.target.value)
                    if (errors.subject) setErrors((prev) => ({ ...prev, subject: '' }))
                  }}
                  placeholder="e.g., Data Structures & Algorithms"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {errors.subject ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.subject}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Author / Instructor <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <input
                  id="input-author"
                  type="text"
                  required
                  value={authorName}
                  onChange={(event) => {
                    setAuthorName(event.target.value)
                    if (errors.authorName) setErrors((prev) => ({ ...prev, authorName: '' }))
                  }}
                  placeholder="e.g., Prof. R. Patel or contributor name"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {errors.authorName ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.authorName}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Course code
                </span>
                <input
                  id="input-course"
                  type="text"
                  value={courseCode}
                  onChange={(event) => {
                    setCourseCode(event.target.value)
                    if (errors.courseCode) setErrors((prev) => ({ ...prev, courseCode: '' }))
                  }}
                  placeholder="e.g., CS 301"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {errors.courseCode ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.courseCode}
                  </span>
                ) : null}
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Academic year <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  id="input-year"
                  value={academicYear}
                  onChange={(event) => setAcademicYear(event.target.value)}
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
                  Term / Edition
                </span>
                <input
                  id="input-term"
                  type="text"
                  value={editionOrTerm}
                  onChange={(event) => {
                    setEditionOrTerm(event.target.value)
                    if (errors.editionOrTerm) setErrors((prev) => ({ ...prev, editionOrTerm: '' }))
                  }}
                  placeholder="e.g., Fall 2026"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
                />
                {errors.editionOrTerm ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.editionOrTerm}
                  </span>
                ) : null}
              </label>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Description &amp; topic summary <span className="text-light-error dark:text-dark-error">*</span>
              </span>
              <textarea
                id="input-description"
                rows={3}
                required
                value={description}
                onChange={(event) => {
                  setDescription(event.target.value)
                  if (errors.description) setErrors((prev) => ({ ...prev, description: '' }))
                }}
                placeholder="Summarize chapters covered, key problem sets, or exam topics included in this PDF (at least 10 characters)..."
                className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              {errors.description ? (
                <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {errors.description}
                </span>
              ) : null}
            </label>

            {/* 4. Visibility & Sharing Preferences */}
            <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-md">
              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                Visibility &amp; Sharing Preferences
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Campus visibility
                  </span>
                  <select
                    id="input-visibility"
                    value={visibility}
                    onChange={(event) => setVisibility(event.target.value)}
                    className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    {VISIBILITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Access permission
                  </span>
                  <select
                    id="input-permission"
                    value={accessPermission}
                    onChange={(event) => setAccessPermission(event.target.value)}
                    className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    {DIGITAL_PERMISSIONS.map((perm) => (
                      <option key={perm.value} value={perm.value}>
                        {perm.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="inline-flex items-start gap-gutter-sm cursor-pointer">
                <input
                  id="input-integrity"
                  type="checkbox"
                  checked={integrityAccepted}
                  onChange={(event) => {
                    setIntegrityAccepted(event.target.checked)
                    if (errors.integrityAccepted) {
                      setErrors((prev) => ({ ...prev, integrityAccepted: '' }))
                    }
                  }}
                  className="mt-1 rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  I confirm this material complies with institutional academic integrity guidelines and I have permission to share it.
                </span>
              </label>
              {errors.integrityAccepted ? (
                <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {errors.integrityAccepted}
                </span>
              ) : null}
            </div>

            {/* Submit Actions */}
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <Button variant="secondary" size="lg" disabled={isSubmitting} onClick={resetForm}>
                Reset Form
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="lg"
                icon="publish"
                disabled={isSubmitting}
                className="w-full sm:w-auto"
              >
                {isSubmitting ? 'Publishing...' : 'Publish Resource'}
              </Button>
            </div>
          </form>
        </section>

        {/* Right Column: Live Summary Preview & Submission Status */}
        <aside aria-label="PDF preview and upload status" className="lg:col-span-5 flex flex-col gap-gutter-md">
          {publishedResource ? (
            <div className="p-gutter-md rounded-lg bg-success-container text-on-success-container border border-success/30 flex flex-col gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-headline-md shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-headline text-title-md">
                    Resource Published to Catalog
                  </span>
                  <span className="font-body text-body-sm">
                    &ldquo;{publishedResource.title}&rdquo; is now saved and discoverable by authorized campus peers.
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                <Link
                  to={`/resources/${publishedResource.id}`}
                  className="px-gutter-md py-gutter-xs rounded bg-success text-on-success font-label text-label-md"
                >
                  View Listing
                </Link>
                <Link
                  to="/discover"
                  className="px-gutter-md py-gutter-xs rounded border border-on-success-container/30 font-label text-label-md"
                >
                  Open Catalog
                </Link>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-gutter-md py-gutter-xs rounded border border-on-success-container/30 font-label text-label-md"
                >
                  Share Another
                </button>
              </div>
            </div>
          ) : null}

          {/* PDF Summary Preview Card */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary" aria-hidden="true">
                  preview
                </span>
                <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Listing Summary
                </span>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {documentFile ? formatFileSize(documentFile.size) : 'No file selected'}
              </span>
            </div>

            {!documentFile ? (
              <div className="py-section px-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center text-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-display-lg-mobile text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  aria-hidden="true"
                >
                  find_in_page
                </span>
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  PDF summary will appear here
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                  Select or drop a PDF on the left to review its filename, size, and catalog metadata before publishing.
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <StatusChip tone="primary">{resourceType}</StatusChip>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {courseCode.trim() ? courseCode.trim().toUpperCase() : academicYear}
                    </span>
                  </div>
                  <div className="p-gutter-md rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                    <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {title.trim() || 'Untitled PDF Resource'}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {[
                        authorName.trim() ? `By ${authorName.trim()}` : null,
                        department || null,
                        subject.trim() || null,
                        editionOrTerm.trim() || null,
                      ]
                        .filter(Boolean)
                        .join(' · ') || 'Complete the form fields to preview metadata'}
                    </span>
                    <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                      <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary break-all">
                        {documentFile.name}
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        {description.trim() || 'Description will appear in catalog discovery.'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live Visibility & Permission Summary */}
                <div className="grid grid-cols-2 gap-gutter-sm">
                  <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Visibility
                    </span>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      {visibilityLabel}
                    </span>
                  </div>
                  <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Access
                    </span>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      {permissionLabel}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </>
  )
}
