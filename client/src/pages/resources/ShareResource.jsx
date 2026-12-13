import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { StatusChip } from '../../components/common/StatusChip'
import { createLocalSharedResource } from '../../routes/services/resourcesService'

const RESOURCE_TYPE_OPTIONS = [
  { value: 'Notes', icon: 'edit_note' },
  { value: 'Textbook', icon: 'menu_book' },
  { value: 'Question Paper', icon: 'quiz' },
  { value: 'Reference Material', icon: 'library_books' },
]

const SUBJECT_CATEGORIES = [
  'Computer Science',
  'Mathematics',
  'Biology & Chemistry',
  'Economics',
  'Physics & Engineering',
]

const ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate']

const MAX_PDF_BYTES = 25 * 1024 * 1024

export default function ShareResource() {
  const [screenState, setScreenState] = useState('empty')
  const [dragActive, setDragActive] = useState(false)

  const [selectedFile, setSelectedFile] = useState(null)
  const [resourceType, setResourceType] = useState('Notes')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('')
  const [author, setAuthor] = useState('')
  const [courseCode, setCourseCode] = useState('')
  const [academicYear, setAcademicYear] = useState('3rd Year')
  const [term, setTerm] = useState('')
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState('Campus-wide (bitsathy.ac.in)')
  const [permission, setPermission] = useState('Downloadable')
  const [integrityAccepted, setIntegrityAccepted] = useState(false)

  const [errors, setErrors] = useState({})
  const [fileError, setFileError] = useState('')
  const [publishedResource, setPublishedResource] = useState(null)

  useEffect(() => {
    document.title = 'AccessHub — Share a Resource'
  }, [])

  function applyScreenState(nextState) {
    setScreenState(nextState)
    setErrors({})
    setFileError('')

    if (nextState === 'empty') {
      setSelectedFile(null)
      setTitle('')
      setCategory('')
      setAuthor('')
      setCourseCode('')
      setTerm('')
      setDescription('')
      setIntegrityAccepted(false)
      setPublishedResource(null)
      return
    }

    if (nextState === 'validation') {
      setSelectedFile(null)
      setPublishedResource(null)
      setFileError('Invalid file type or missing PDF: only .pdf files up to 25 MB are accepted.')
      setErrors({
        title: 'Enter a descriptive resource title.',
        category: 'Choose a subject category.',
        author: 'Specify the author or course instructor.',
        description: 'Add a brief description so peers know what is inside.',
        integrity: 'Please confirm the academic integrity statement before publishing.',
      })
      return
    }

    setTitle('CS 301 Dynamic Programming & Graph Algorithms')
    setCategory('Computer Science')
    setAuthor('Jordan A.')
    setCourseCode('CS 301')
    setTerm('Fall 2026')
    setDescription(
      'Complete lecture notes covering dynamic programming recurrences, Bellman-Ford, and midterm practice problems.',
    )
    setIntegrityAccepted(true)

    if (nextState === 'uploading') {
      setSelectedFile({
        name: 'CS301_Algorithms_Midterm_Notes.pdf',
        meta: '6.4 MB · 24 pages · PDF',
        sizeLabel: '6.4 MB',
        badge: 'Uploading 64%',
        badgeTone: 'primary',
        progressPct: 64,
        progressDetail: '4.1 MB of 6.4 MB uploaded',
        progressLabel: '64%',
        barTone: 'bg-light-primary dark:bg-dark-primary',
      })
    } else if (nextState === 'success') {
      setSelectedFile({
        name: 'CS301_Algorithms_Midterm_Notes.pdf',
        meta: '6.4 MB · 24 pages · PDF',
        sizeLabel: '6.4 MB',
        badge: 'Uploaded ✓',
        badgeTone: 'success',
        progressPct: 100,
        progressDetail: '6.4 MB verified & indexed',
        progressLabel: '100%',
        barTone: 'bg-success',
      })
    } else if (nextState === 'upload-error') {
      setSelectedFile({
        name: 'Large_Textbook_Scan.pdf',
        meta: '29.4 MB · Exceeds 25 MB limit',
        sizeLabel: '29.4 MB',
        badge: 'Upload Failed',
        badgeTone: 'error',
        progressPct: 42,
        progressDetail: 'Upload interrupted at 42%',
        progressLabel: 'Failed',
        barTone: 'bg-light-error dark:bg-dark-error',
      })
    } else if (nextState === 'duplicate') {
      setSelectedFile({
        name: 'CS301_Algorithms_Midterm_Notes.pdf',
        meta: '6.4 MB · Checksum match found',
        sizeLabel: '6.4 MB',
        badge: 'Duplicate Found',
        badgeTone: 'warning',
        progressPct: 100,
        progressDetail: 'Matches existing catalog resource',
        progressLabel: '100%',
        barTone: 'bg-warning',
      })
    }
  }

  function validateAndLoadPdf(file) {
    setErrors({})
    setFileError('')

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) {
      setFileError(`"${file.name}" is not a PDF. Please upload a .pdf document.`)
      return
    }

    if (file.size > MAX_PDF_BYTES) {
      setScreenState('upload-error')
      setSelectedFile({
        name: file.name,
        meta: `${(file.size / (1024 * 1024)).toFixed(1)} MB · Exceeds 25 MB limit`,
        sizeLabel: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        badge: 'Upload Failed',
        badgeTone: 'error',
        progressPct: 42,
        progressDetail: 'File exceeds 25 MB limit',
        progressLabel: 'Failed',
        barTone: 'bg-light-error dark:bg-dark-error',
      })
      return
    }

    const mb = Math.max(0.1, file.size / (1024 * 1024)).toFixed(1)
    setScreenState('uploading')
    setSelectedFile({
      name: file.name,
      meta: `${mb} MB · PDF`,
      sizeLabel: `${mb} MB`,
      badge: 'Ready for Publish',
      badgeTone: 'primary',
      progressPct: 100,
      progressDetail: `${mb} MB staged locally`,
      progressLabel: '100%',
      barTone: 'bg-light-primary dark:bg-dark-primary',
    })
  }

  function handlePublish(event) {
    event.preventDefault()
    const nextErrors = {}

    if (!selectedFile) {
      setFileError('Please select or drop a PDF file before publishing.')
    } else {
      setFileError('')
    }

    if (!title.trim()) nextErrors.title = 'Enter a descriptive resource title.'
    if (!category) nextErrors.category = 'Choose a subject category.'
    if (!author.trim()) nextErrors.author = 'Specify the author or course instructor.'
    if (!description.trim()) {
      nextErrors.description = 'Add a brief description so peers know what is inside.'
    }
    if (!integrityAccepted) {
      nextErrors.integrity =
        'Please confirm the academic integrity statement before publishing.'
    }

    setErrors(nextErrors)
    if (!selectedFile || Object.keys(nextErrors).length > 0) {
      return
    }

    const created = createLocalSharedResource({
      format: 'digital',
      resourceType,
      title,
      category,
      courseCode: courseCode || 'CS 301',
      yearLabel: academicYear,
      editionOrTerm: term || 'Fall 2026',
      description,
      accessPermission: permission,
      visibility,
      authorName: author,
      fileName: selectedFile.name,
      fileSizeLabel: selectedFile.sizeLabel,
    })

    setPublishedResource(created)
    setScreenState('success')
    setSelectedFile((prev) =>
      prev
        ? {
            ...prev,
            badge: 'Published locally ✓',
            badgeTone: 'success',
            progressPct: 100,
            progressDetail: `${prev.sizeLabel} staged in catalog preview`,
            progressLabel: '100%',
            barTone: 'bg-success',
          }
        : null,
    )
  }

  const previewTitle = title.trim() || 'CS 301 Dynamic Programming & Graph Algorithms'
  const previewAuthor = author.trim() || 'Jordan A.'
  const previewCategory = category || 'Computer Science'
  const previewCourse = courseCode.trim() || 'CS 301'
  const previewTerm = term.trim() || 'Fall 2026'
  const previewVisibility = visibility.split(' (')[0]

  return (
    <>
      {/* Page Header & State Preview Bar */}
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

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Share a Resource
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
              Upload a verified academic PDF, configure visibility and sharing permissions, and preview how your resource will appear in the campus catalog.
            </p>
          </div>

          {/* Interactive State Switcher */}
          <div className="flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant self-start lg:self-auto">
            <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              State:
            </span>
            {[
              { id: 'empty', label: 'Empty' },
              { id: 'uploading', label: 'Uploading' },
              { id: 'success', label: 'Success' },
              { id: 'upload-error', label: 'Upload Error' },
              { id: 'duplicate', label: 'Duplicate' },
              { id: 'validation', label: 'Validation' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => applyScreenState(item.id)}
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm ${
                  screenState === item.id
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Two-Column Workspace Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column: Upload Area & Metadata Form */}
        <section
          aria-label="Resource upload and details"
          className="lg:col-span-7 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg"
        >
          <form noValidate onSubmit={handlePublish} className="flex flex-col gap-gutter-lg">
            {/* 1. PDF Drag-and-Drop Upload Area */}
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  PDF Document
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  PDF only · Max 25 MB
                </span>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragActive(true)
                }}
                onDragLeave={(event) => {
                  event.preventDefault()
                  setDragActive(false)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  setDragActive(false)
                  const dropped = event.dataTransfer?.files?.[0]
                  if (dropped) validateAndLoadPdf(dropped)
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
                      onChange={(event) => {
                        const file = event.target.files?.[0]
                        if (file) validateAndLoadPdf(file)
                        event.target.value = ''
                      }}
                      className="hidden"
                    />
                  </label>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => applyScreenState('uploading')}
                  >
                    Use Sample PDF
                  </Button>
                </div>
              </div>

              {fileError ? <AlertBanner tone="error" message={fileError} /> : null}

              {/* Selected File & Upload Progress Indicator */}
              {selectedFile ? (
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
                          {selectedFile.name}
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                          {selectedFile.meta}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <StatusChip tone={selectedFile.badgeTone} mono>
                        {selectedFile.badge}
                      </StatusChip>
                      <button
                        type="button"
                        onClick={() => applyScreenState('empty')}
                        aria-label="Remove selected file"
                        className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          close
                        </span>
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                      <div
                        className={`h-2 rounded-full transition-all duration-surface-enter ease-surface-enter ${selectedFile.barTone}`}
                        style={{ width: `${selectedFile.progressPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      <span>{selectedFile.progressDetail}</span>
                      <span>{selectedFile.progressLabel}</span>
                    </div>
                  </div>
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
                  Subject / Category <span className="text-light-error dark:text-dark-error">*</span>
                </span>
                <select
                  id="input-category"
                  value={category}
                  onChange={(event) => {
                    setCategory(event.target.value)
                    if (errors.category) setErrors((prev) => ({ ...prev, category: '' }))
                  }}
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                >
                  <option value="">Select subject...</option>
                  {SUBJECT_CATEGORIES.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                </select>
                {errors.category ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.category}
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
                  value={author}
                  onChange={(event) => {
                    setAuthor(event.target.value)
                    if (errors.author) setErrors((prev) => ({ ...prev, author: '' }))
                  }}
                  placeholder="e.g., Prof. R. Patel / Jordan A."
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                {errors.author ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {errors.author}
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
                  onChange={(event) => setCourseCode(event.target.value)}
                  placeholder="e.g., CS 301"
                  className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </label>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Academic year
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
                    value={term}
                    onChange={(event) => setTerm(event.target.value)}
                    placeholder="Fall 2026"
                    className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
                  />
                </label>
              </div>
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
                placeholder="Summarize chapters covered, key problem sets, or exam topics included in this PDF..."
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
                    <option value="Campus-wide (bitsathy.ac.in)">Campus-wide (bitsathy.ac.in)</option>
                    <option value="Department only">Department only</option>
                    <option value="Course-specific">Course-specific (enrolled peers)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                    Access permission
                  </span>
                  <select
                    id="input-permission"
                    value={permission}
                    onChange={(event) => setPermission(event.target.value)}
                    className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="Downloadable">Downloadable (PDF + AI Tutor Q&amp;A)</option>
                    <option value="View-only">View-only (In-browser reader)</option>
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
                    if (errors.integrity) setErrors((prev) => ({ ...prev, integrity: '' }))
                  }}
                  className="mt-1 rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  I confirm this material complies with institutional academic integrity guidelines and I have permission to share it.
                </span>
              </label>
              {errors.integrity ? (
                <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {errors.integrity}
                </span>
              ) : null}
            </div>

            {/* Submit Actions */}
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <Button variant="secondary" size="lg" onClick={() => applyScreenState('empty')}>
                Reset Form
              </Button>
              <Button type="submit" variant="primary" size="lg" icon="publish" className="w-full sm:w-auto">
                Publish Resource
              </Button>
            </div>
          </form>
        </section>

        {/* Right Column: PDF Preview & Upload Feedback States */}
        <aside aria-label="PDF preview and upload status" className="lg:col-span-5 flex flex-col gap-gutter-md">
          {screenState === 'success' ? (
            <div className="p-gutter-md rounded-lg bg-success-container text-on-success-container border border-success/30 flex flex-col gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-headline-md shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-headline text-title-md">
                    {publishedResource
                      ? 'Resource Staged in Local Catalog'
                      : 'Resource Published to Catalog'}
                  </span>
                  <span className="font-body text-body-sm">
                    {publishedResource
                      ? `"${publishedResource.title}" was added to the local preview catalog (backend API not connected yet).`
                      : 'Your PDF is live for verified bitsathy.ac.in students and ready for AI Tutor Q&A.'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                <Link
                  to={publishedResource ? `/resources/${publishedResource.id}` : '/discover'}
                  className="px-gutter-md py-gutter-xs rounded bg-success text-on-success font-label text-label-md"
                >
                  {publishedResource ? 'View Listing' : 'View in Catalog'}
                </Link>
                {publishedResource ? (
                  <Link
                    to="/discover"
                    className="px-gutter-md py-gutter-xs rounded border border-on-success-container/30 font-label text-label-md"
                  >
                    Open Catalog
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={() => applyScreenState('empty')}
                  className="px-gutter-md py-gutter-xs rounded border border-on-success-container/30 font-label text-label-md"
                >
                  Share Another
                </button>
              </div>
            </div>
          ) : null}

          {screenState === 'upload-error' ? (
            <div className="p-gutter-md rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error dark:border-dark-error flex flex-col gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-headline-md shrink-0" aria-hidden="true">
                  cloud_off
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-headline text-title-md">Upload Failed</span>
                  <span className="font-body text-body-sm">
                    Connection interrupted at 42% while uploading Large_Textbook_Scan.pdf (29.4 MB). Ensure the file is under 25 MB and retry.
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => applyScreenState('uploading')}
                  className="px-gutter-md py-gutter-xs rounded bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-md"
                >
                  Retry Upload
                </button>
                <button
                  type="button"
                  onClick={() => applyScreenState('empty')}
                  className="px-gutter-md py-gutter-xs rounded border border-light-error/40 dark:border-dark-error/40 font-label text-label-md"
                >
                  Choose Different File
                </button>
              </div>
            </div>
          ) : null}

          {screenState === 'duplicate' ? (
            <div className="p-gutter-md rounded-lg bg-warning-container text-on-warning-container border border-warning/40 flex flex-col gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-headline-md shrink-0" aria-hidden="true">
                  content_copy
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-headline text-title-md">Duplicate Resource Detected</span>
                  <span className="font-body text-body-sm">
                    An identical PDF (CS301_Algorithms_Midterm_Notes.pdf) was already shared by Maya Krishnan on Nov 18.
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                <Link
                  to="/resources/intro-to-algorithms"
                  className="px-gutter-md py-gutter-xs rounded bg-warning text-on-warning font-label text-label-md"
                >
                  Open Existing Resource
                </Link>
                <button
                  type="button"
                  onClick={() => applyScreenState('empty')}
                  className="px-gutter-md py-gutter-xs rounded border border-on-warning-container/30 font-label text-label-md"
                >
                  Upload Different PDF
                </button>
              </div>
            </div>
          ) : null}

          {/* PDF Preview Card */}
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex items-center gap-gutter-xs">
                <span className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary" aria-hidden="true">
                  preview
                </span>
                <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  PDF Preview
                </span>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {selectedFile ? selectedFile.sizeLabel : screenState === 'validation' ? 'Validation required' : 'No file loaded'}
              </span>
            </div>

            {!selectedFile ? (
              <div className="py-section px-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-dashed border-light-outline-variant dark:border-dark-outline-variant flex flex-col items-center text-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-display-lg-mobile text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  aria-hidden="true"
                >
                  find_in_page
                </span>
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  PDF preview will appear here
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                  Select or drop a PDF on the left to inspect its first page, file size, and catalog summary card.
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                <div className="p-gutter-md rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <StatusChip tone="primary">{resourceType}</StatusChip>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {previewCourse} · Page 1
                    </span>
                  </div>
                  <div className="p-gutter-md rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                    <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      {previewTitle}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      By {previewAuthor} · {previewCategory} · {previewTerm}
                    </span>
                    <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                      <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                        {selectedFile.name}
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        {description.trim() ||
                          'Recurrence relations, worked examples, and key topic notes ready for peer discovery.'}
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
                      {previewVisibility}
                    </span>
                  </div>
                  <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Access
                    </span>
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      {permission}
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
