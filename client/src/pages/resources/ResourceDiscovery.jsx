import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { ProtectedCoverImage } from '../../components/common/ProtectedCoverImage'
import { SearchInput } from '../../components/common/SearchInput'
import { SkeletonCard } from '../../components/common/SkeletonCard'
import { StatusChip } from '../../components/common/StatusChip'
import { useAuth } from '../../routes/hooks/useAuth'
import {
  ACADEMIC_YEAR_BUCKETS,
  AVAILABILITY_STATUSES,
  DIGITAL_RESOURCE_TYPES,
  PHYSICAL_RESOURCE_TYPES,
  RESOURCE_DEPARTMENTS,
  RESOURCE_TYPES,
  formatAvailabilityBadge,
  formatFileSize,
  getResourceTypeIcon,
  getResources,
  getUserInitials,
} from '../../routes/services/resourceService'

const DEFAULT_PAGE_LIMIT = 12

function buildResourceCardMeta(resource) {
  if (resource.format === 'physical') {
    const parts = []
    if (resource.editionOrTerm) parts.push(resource.editionOrTerm)
    if (resource.lendingDurationDays) parts.push(`${resource.lendingDurationDays}-day loan`)
    return parts.join(' · ') || 'Physical Loan'
  }

  const parts = []
  if (resource.documentFile?.sizeBytes) {
    parts.push(formatFileSize(resource.documentFile.sizeBytes))
  }
  if (resource.accessPermission === 'view-only') {
    parts.push('View-only')
  } else if (resource.accessPermission === 'downloadable') {
    parts.push('Downloadable')
  }
  return parts.join(' · ') || 'Digital PDF'
}

export default function ResourceDiscovery() {
  const { accessToken, refreshSession } = useAuth()

  const [searchQuery, setSearchQuery] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [subjectInput, setSubjectInput] = useState('')
  const [debouncedSubject, setDebouncedSubject] = useState('')

  const [selectedFormat, setSelectedFormat] = useState('all')
  const [availabilityStatus, setAvailabilityStatus] = useState('')
  const [academicYearBucket, setAcademicYearBucket] = useState('')
  const [department, setDepartment] = useState('')
  const [resourceType, setResourceType] = useState('')
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const [resources, setResources] = useState([])
  const [pagination, setPagination] = useState({
    page: 1,
    limit: DEFAULT_PAGE_LIMIT,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false,
  })
  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const [reloadNonce, setReloadNonce] = useState(0)

  const requestSeqRef = useRef(0)

  useEffect(() => {
    document.title = 'AccessHub — Resource Discovery'
  }, [])

  // Debounce non-empty free-text search input and reset page to 1 when applied
  useEffect(() => {
    const trimmed = searchQuery.trim()
    if (!trimmed) return undefined
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Debounce non-empty subject filter input and reset page to 1 when applied
  useEffect(() => {
    const trimmed = subjectInput.trim()
    if (!trimmed) return undefined
    const timer = setTimeout(() => {
      setDebouncedSubject(trimmed)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [subjectInput])

  const loadTriggerRef = reloadNonce

  useEffect(() => {
    const controller = new AbortController()
    const requestId = ++requestSeqRef.current
    void loadTriggerRef

    async function fetchCatalog() {
      setLoading(true)
      setErrorMessage('')

      const result = await getResources({
        params: {
          page,
          limit: DEFAULT_PAGE_LIMIT,
          format: selectedFormat === 'all' ? '' : selectedFormat,
          department,
          subject: debouncedSubject,
          academicYearBucket,
          resourceType,
          availabilityStatus,
          q: debouncedSearch,
          sort: sortBy,
        },
        accessToken,
        refreshSession,
        signal: controller.signal,
      })

      if (controller.signal.aborted || requestSeqRef.current !== requestId) {
        return
      }

      if (!result.ok) {
        setErrorMessage(result.message || 'Unable to load campus resources.')
        setResources([])
        setLoading(false)
        return
      }

      setResources(result.resources)
      setPagination(result.pagination)
      setLoading(false)
    }

    fetchCatalog()

    return () => {
      controller.abort()
    }
  }, [
    page,
    selectedFormat,
    department,
    debouncedSubject,
    academicYearBucket,
    resourceType,
    availabilityStatus,
    debouncedSearch,
    sortBy,
    accessToken,
    refreshSession,
    loadTriggerRef,
  ])

  function handleFormatChange(nextFormat) {
    setSelectedFormat(nextFormat)
    if (
      nextFormat === 'physical' &&
      resourceType &&
      !PHYSICAL_RESOURCE_TYPES.includes(resourceType)
    ) {
      setResourceType('')
    } else if (
      nextFormat === 'digital' &&
      resourceType &&
      !DIGITAL_RESOURCE_TYPES.includes(resourceType)
    ) {
      setResourceType('')
    }
    setPage(1)
  }

  function handleFilterUpdate(setter, nextValue) {
    setter((prev) => (prev === nextValue ? '' : nextValue))
    setPage(1)
  }

  function handleSortChange(nextSort) {
    setSortBy(nextSort)
    setPage(1)
  }

  function resetAllFilters() {
    setSearchQuery('')
    setDebouncedSearch('')
    setSubjectInput('')
    setDebouncedSubject('')
    setSelectedFormat('all')
    setAvailabilityStatus('')
    setAcademicYearBucket('')
    setDepartment('')
    setResourceType('')
    setSortBy('newest')
    setPage(1)
  }

  const availableTypeOptions =
    selectedFormat === 'physical'
      ? PHYSICAL_RESOURCE_TYPES
      : selectedFormat === 'digital'
        ? DIGITAL_RESOURCE_TYPES
        : RESOURCE_TYPES

  const activeFilterChips = [
    ...(selectedFormat !== 'all'
      ? [
          {
            key: `format-${selectedFormat}`,
            label: selectedFormat === 'digital' ? 'Digital PDFs' : 'Physical & Notes',
            onRemove: () => handleFormatChange('all'),
          },
        ]
      : []),
    ...(availabilityStatus
      ? [
          {
            key: `avail-${availabilityStatus}`,
            label:
              AVAILABILITY_STATUSES.find((item) => item.value === availabilityStatus)
                ?.label || availabilityStatus,
            onRemove: () => {
              setAvailabilityStatus('')
              setPage(1)
            },
          },
        ]
      : []),
    ...(academicYearBucket
      ? [
          {
            key: `year-${academicYearBucket}`,
            label: academicYearBucket,
            onRemove: () => {
              setAcademicYearBucket('')
              setPage(1)
            },
          },
        ]
      : []),
    ...(department
      ? [
          {
            key: `dept-${department}`,
            label: department,
            onRemove: () => {
              setDepartment('')
              setPage(1)
            },
          },
        ]
      : []),
    ...(resourceType
      ? [
          {
            key: `type-${resourceType}`,
            label: resourceType,
            onRemove: () => {
              setResourceType('')
              setPage(1)
            },
          },
        ]
      : []),
    ...(debouncedSubject
      ? [
          {
            key: `subject-${debouncedSubject}`,
            label: `Subject: ${debouncedSubject}`,
            onRemove: () => {
              setSubjectInput('')
              setDebouncedSubject('')
              setPage(1)
            },
          },
        ]
      : []),
    ...(debouncedSearch
      ? [
          {
            key: `q-${debouncedSearch}`,
            label: `Search: "${debouncedSearch}"`,
            onRemove: () => {
              setSearchQuery('')
              setDebouncedSearch('')
              setPage(1)
            },
          },
        ]
      : []),
  ]

  const hasAnyActiveFilters = activeFilterChips.length > 0
  const startIndex =
    pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1
  const endIndex = Math.min(
    pagination.page * pagination.limit,
    pagination.totalItems,
  )

  return (
    <>
      {/* Editorial Header */}
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
          Campus Resource Catalog
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl text-pretty">
          Discover textbooks, handwritten notes, and study PDFs shared across campus.
        </p>
      </header>

      {/* Search & Format Controls Toolbar */}
      <section
        aria-label="Catalog search and format filter"
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-sm sm:p-gutter-md shadow-card flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm lg:gap-gutter-md"
      >
        <form
          role="search"
          onSubmit={(event) => event.preventDefault()}
          className="flex-1 min-w-0"
        >
          <SearchInput
            id="catalog-search"
            value={searchQuery}
            onChange={(event) => {
              const nextValue = event.target.value
              setSearchQuery(nextValue)
              if (!nextValue.trim()) {
                setDebouncedSearch('')
                setPage(1)
              }
            }}
            onClear={() => {
              setSearchQuery('')
              setDebouncedSearch('')
              setPage(1)
            }}
            placeholder="Search textbooks, PDFs, subjects, authors, or course codes..."
            ariaLabel="Search resources, courses, or authors"
          />
        </form>

        <div
          role="tablist"
          aria-label="Resource format"
          className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start lg:self-auto"
        >
          {[
            { id: 'all', label: 'All Resources', icon: null },
            { id: 'digital', label: 'Digital PDFs', icon: 'picture_as_pdf' },
            { id: 'physical', label: 'Physical & Notes', icon: 'menu_book' },
          ].map((tab) => {
            const isSelected = selectedFormat === tab.id
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                aria-pressed={isSelected}
                onClick={() => handleFormatChange(tab.id)}
                className={`inline-flex items-center gap-gutter-xs px-gutter-sm sm:px-gutter-md py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
                  isSelected
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {tab.icon ? (
                  <span className="material-symbols-outlined text-label-lg" aria-hidden="true">
                    {tab.icon}
                  </span>
                ) : null}
                <span className="whitespace-nowrap">{tab.label}</span>
              </button>
            )
          })}
        </div>
      </section>

      {/* Left Filter Rail + Responsive Resource Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-gutter-lg items-start">
        {/* Mobile & Tablet Filter / Sort Row (< lg) */}
        <div className="lg:hidden flex flex-wrap items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
            aria-controls="catalog-filters"
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface shadow-card"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              tune
            </span>
            <span>
              Filters{activeFilterChips.length > 0 ? ` (${activeFilterChips.length})` : ''}
            </span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              {mobileFiltersOpen ? 'expand_less' : 'expand_more'}
            </span>
          </button>

          <div className="flex items-center gap-gutter-xs">
            <label
              htmlFor="sort-select-mobile"
              className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Sort:
            </label>
            <select
              id="sort-select-mobile"
              value={sortBy}
              onChange={(event) => handleSortChange(event.target.value)}
              className="rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface dark:text-dark-on-surface py-gutter-xs pl-gutter-sm pr-gutter-lg focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
        </div>

        {/* Left Filter Rail */}
        <aside
          id="catalog-filters"
          aria-label="Catalog filters"
          className={`${
            mobileFiltersOpen ? 'flex' : 'hidden'
          } lg:flex lg:sticky lg:top-20 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md shadow-card flex-col gap-gutter-md`}
        >
          <div className="flex items-center justify-between pb-gutter-xs border-b border-light-outline-variant dark:border-dark-outline-variant">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Filters
            </h2>
            <button
              type="button"
              onClick={resetAllFilters}
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              Reset all
            </button>
          </div>

          {/* Availability Filter */}
          <div className="flex flex-col gap-gutter-sm">
            <h3 className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Availability
            </h3>
            {AVAILABILITY_STATUSES.map((option) => (
              <label key={option.value} className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="radio"
                  name="availability-filter"
                  checked={availabilityStatus === option.value}
                  onChange={() => handleFilterUpdate(setAvailabilityStatus, option.value)}
                  onClick={() => {
                    if (availabilityStatus === option.value) {
                      setAvailabilityStatus('')
                      setPage(1)
                    }
                  }}
                  className="border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {option.label}
                </span>
              </label>
            ))}
          </div>

          {/* Academic Year Filter */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <h3 className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Academic Year
            </h3>
            {ACADEMIC_YEAR_BUCKETS.map((yearBucket) => (
              <label key={yearBucket} className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="radio"
                  name="year-bucket-filter"
                  checked={academicYearBucket === yearBucket}
                  onChange={() => handleFilterUpdate(setAcademicYearBucket, yearBucket)}
                  onClick={() => {
                    if (academicYearBucket === yearBucket) {
                      setAcademicYearBucket('')
                      setPage(1)
                    }
                  }}
                  className="border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {yearBucket}
                </span>
              </label>
            ))}
          </div>

          {/* Department Filter */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <label
              htmlFor="department-filter-select"
              className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Department
            </label>
            <select
              id="department-filter-select"
              value={department}
              onChange={(event) => {
                setDepartment(event.target.value)
                setPage(1)
              }}
              className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="">All departments</option>
              {RESOURCE_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Resource Type Filter */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <label
              htmlFor="type-filter-select"
              className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Resource Type
            </label>
            <select
              id="type-filter-select"
              value={resourceType}
              onChange={(event) => {
                setResourceType(event.target.value)
                setPage(1)
              }}
              className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="">All types</option>
              {availableTypeOptions.map((typeOption) => (
                <option key={typeOption} value={typeOption}>
                  {typeOption}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Filter */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <label
              htmlFor="subject-filter-input"
              className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Subject (Exact)
            </label>
            <input
              id="subject-filter-input"
              type="text"
              value={subjectInput}
              onChange={(event) => {
                const nextValue = event.target.value
                setSubjectInput(nextValue)
                if (!nextValue.trim()) {
                  setDebouncedSubject('')
                  setPage(1)
                }
              }}
              placeholder="e.g., Algorithms"
              className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant"
            />
          </div>
        </aside>

        {/* Catalog Feed */}
        <section aria-label="Shared resources" className="flex flex-col gap-gutter-md min-w-0">
          {/* Active Filters & Desktop Sort Bar */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {loading
                  ? 'Loading campus resources...'
                  : pagination.totalItems === 0
                    ? '0 campus resources found'
                    : `Showing ${startIndex}–${endIndex} of ${pagination.totalItems} campus resource${
                        pagination.totalItems === 1 ? '' : 's'
                      }`}
              </span>

              {activeFilterChips.map((chip) => (
                <span
                  key={chip.key}
                  className="inline-flex items-center gap-gutter-xs pl-gutter-sm pr-gutter-xs py-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm"
                >
                  <span>{chip.label}</span>
                  <button
                    type="button"
                    onClick={chip.onRemove}
                    aria-label={`Remove ${chip.label} filter`}
                    className="inline-flex items-center justify-center w-5 h-5 rounded hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    <span className="material-symbols-outlined text-label-md" aria-hidden="true">
                      close
                    </span>
                  </button>
                </span>
              ))}
            </div>

            <div className="hidden lg:flex items-center gap-gutter-sm">
              <label
                htmlFor="sort-select"
                className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Sort by
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(event) => handleSortChange(event.target.value)}
                className="rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface dark:text-dark-on-surface py-gutter-xs pl-gutter-sm pr-gutter-lg focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
              </select>
            </div>
          </div>

          {errorMessage ? (
            <AlertBanner
              tone="error"
              message={errorMessage}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReloadNonce((prev) => prev + 1)}
                >
                  Retry
                </Button>
              }
            />
          ) : null}

          {/* Loading State */}
          {loading ? (
            <div
              aria-busy="true"
              aria-label="Loading resources"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md"
            >
              {Array.from({ length: 6 }).map((_, index) => (
                <SkeletonCard key={index} />
              ))}
            </div>
          ) : errorMessage ? null : resources.length === 0 ? (
            <EmptyState
              icon="search_off"
              title={hasAnyActiveFilters ? 'No matching resources' : 'No resources shared yet'}
              description={
                hasAnyActiveFilters
                  ? 'No published textbooks, handwritten notes, or PDFs match your current search and filter selection.'
                  : 'Be the first verified student to share a textbook, notebook, or PDF study guide with the campus catalog.'
              }
              action={
                hasAnyActiveFilters ? (
                  <Button variant="primary" size="md" onClick={resetAllFilters}>
                    Clear All Filters
                  </Button>
                ) : (
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <Link
                      to="/share"
                      className="px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                    >
                      Share a PDF
                    </Link>
                    <Link
                      to="/share/upload"
                      className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      Share Physical Resource
                    </Link>
                  </div>
                )
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md items-stretch">
                {resources.map((resource) => {
                  const availabilityBadge = formatAvailabilityBadge(
                    resource.availabilityStatus,
                  )
                  const typeIcon = getResourceTypeIcon(resource)
                  const ownerName = resource.owner?.fullName || 'Campus Contributor'
                  const ownerInitials = getUserInitials(ownerName)
                  const ownerSubLabel = [
                    resource.owner?.department || resource.department,
                    resource.owner?.academicYear || resource.academicYear,
                  ]
                    .filter(Boolean)
                    .join(' · ')

                  return (
                    <article
                      key={resource.id}
                      className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary rounded-lg p-gutter-md shadow-card flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change"
                    >
                      <div className="flex flex-col gap-gutter-md">
                        {/* Top Row: Type + Availability */}
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            <span
                              className="material-symbols-outlined text-label-lg text-light-primary dark:text-dark-primary"
                              aria-hidden="true"
                            >
                              {typeIcon}
                            </span>
                            {resource.resourceType}
                          </span>
                          <StatusChip tone={availabilityBadge.tone} mono>
                            {availabilityBadge.label}
                          </StatusChip>
                        </div>

                        {/* Resource Body */}
                        <div className="flex items-start gap-gutter-sm">
                          {resource.coverImage?.url ? (
                            <Link to={`/resources/${resource.id}`} className="shrink-0">
                              <ProtectedCoverImage
                                resourceId={resource.id}
                                coverUrl={resource.coverImage.url}
                                alt={`Front cover of ${resource.title}`}
                                className="w-12 aspect-[3/4] object-cover rounded-md border border-light-outline-variant dark:border-dark-outline-variant shrink-0 bg-light-surface-container-low dark:bg-dark-surface-container"
                                fallbackClassName="w-12 aspect-[3/4] rounded-md border border-light-outline-variant dark:border-dark-outline-variant shrink-0"
                              />
                            </Link>
                          ) : null}
                          <div className="flex flex-col gap-gutter-xs min-w-0">
                            <div className="flex items-center gap-gutter-xs flex-wrap">
                              <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                                {resource.courseCode || resource.subject}
                              </span>
                              <span className="text-light-outline-variant dark:text-dark-outline-variant">
                                ·
                              </span>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                {buildResourceCardMeta(resource)}
                              </span>
                            </div>
                            <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface text-balance">
                              <Link
                                to={`/resources/${resource.id}`}
                                className="hover:text-light-primary dark:hover:text-dark-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
                              >
                                {resource.title}
                              </Link>
                            </h3>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty line-clamp-3">
                              {resource.description}
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Card Footer */}
                      <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <div className="flex items-center gap-gutter-sm min-w-0">
                            <span className="w-7 h-7 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-label text-label-sm shrink-0">
                              {ownerInitials}
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {ownerName}
                              </span>
                              {ownerSubLabel ? (
                                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                                  {ownerSubLabel}
                                </span>
                              ) : null}
                            </div>
                          </div>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                            {resource.department}
                          </span>
                        </div>

                        <Link
                          to={`/resources/${resource.id}`}
                          className="w-full inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-md transition-colors duration-state-change ease-state-change"
                        >
                          {resource.format === 'digital' ? 'Open Resource & PDF' : 'View Resource Details'}
                        </Link>
                      </div>
                    </article>
                  )
                })}
              </div>

              {/* Pagination Controls */}
              {pagination.totalPages > 1 ? (
                <nav
                  aria-label="Catalog pagination"
                  className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <div className="flex items-center gap-gutter-sm">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!pagination.hasPrevPage}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={!pagination.hasNextPage}
                      onClick={() => setPage((prev) => prev + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </nav>
              ) : null}
            </>
          )}
        </section>
      </div>
    </>
  )
}
