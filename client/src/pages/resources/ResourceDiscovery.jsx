import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { Modal } from '../../components/common/Modal'
import { SearchInput } from '../../components/common/SearchInput'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import {
  getMockResources,
  RESOURCE_ACADEMIC_YEARS,
  RESOURCE_DEPARTMENTS,
} from '../../routes/services/resourcesService'

function ResourceCoverThumb({ src, alt }) {
  const [imgFailed, setImgFailed] = useState(false)

  if (!src || imgFailed) {
    return (
      <div className="w-12 aspect-[3/4] rounded-md border border-light-outline-variant dark:border-dark-outline-variant shrink-0 bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          menu_book
        </span>
      </div>
    )
  }

  return (
    <img
      src={src}
      alt={alt}
      onError={() => setImgFailed(true)}
      className="w-12 aspect-[3/4] object-cover rounded-md border border-light-outline-variant dark:border-dark-outline-variant shrink-0 bg-light-surface-container-low dark:bg-dark-surface-container"
    />
  )
}

export default function ResourceDiscovery() {
  const allResources = useMemo(() => getMockResources(), [])

  const [searchQuery, setSearchQuery] = useState('')
  const [selectedFormat, setSelectedFormat] = useState('all')
  const [availabilityFilters, setAvailabilityFilters] = useState([])
  const [yearFilters, setYearFilters] = useState([])
  const [departmentFilters, setDepartmentFilters] = useState([])
  const [minReputationOnly, setMinReputationOnly] = useState(true)
  const [sortBy, setSortBy] = useState('reputation')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const [borrowTarget, setBorrowTarget] = useState(null)
  const [pickupDate, setPickupDate] = useState('2026-12-08')
  const [returnDate, setReturnDate] = useState('2026-12-22')
  const [borrowNote, setBorrowNote] = useState('')
  const [toastState, setToastState] = useState({ open: false, message: '' })

  useEffect(() => {
    document.title = 'AccessHub — Resource Discovery'
  }, [])

  useEffect(() => {
    if (!toastState.open) return undefined
    const timer = setTimeout(() => {
      setToastState({ open: false, message: '' })
    }, 3500)
    return () => clearTimeout(timer)
  }, [toastState.open])

  const formatCounts = useMemo(() => {
    const digital = allResources.filter((r) => r.format === 'digital').length
    const physical = allResources.filter((r) => r.format === 'physical').length
    return {
      all: allResources.length,
      digital,
      physical,
    }
  }, [allResources])

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()

    const list = allResources.filter((item) => {
      if (selectedFormat !== 'all' && item.format !== selectedFormat) return false
      if (
        availabilityFilters.length > 0 &&
        !availabilityFilters.includes(item.availability)
      ) {
        return false
      }
      if (yearFilters.length > 0 && !yearFilters.includes(item.academicYear)) {
        return false
      }
      if (
        departmentFilters.length > 0 &&
        !departmentFilters.includes(item.department)
      ) {
        return false
      }
      if (minReputationOnly && item.owner.rating < 4.5) return false

      if (!q) return true
      return (
        item.title.toLowerCase().includes(q) ||
        item.courseCode.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.owner.name.toLowerCase().includes(q)
      )
    })

    return list.slice().sort((a, b) => {
      if (sortBy === 'available') {
        if (a.availability === b.availability) return b.owner.rating - a.owner.rating
        return a.availability === 'available' ? -1 : 1
      }
      if (sortBy === 'recent') {
        return b.createdAt.localeCompare(a.createdAt)
      }
      return b.owner.rating - a.owner.rating
    })
  }, [
    allResources,
    searchQuery,
    selectedFormat,
    availabilityFilters,
    yearFilters,
    departmentFilters,
    minReputationOnly,
    sortBy,
  ])

  function toggleFilterItem(setter, value) {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    )
  }

  function resetAllFilters() {
    setSearchQuery('')
    setSelectedFormat('all')
    setAvailabilityFilters([])
    setYearFilters([])
    setDepartmentFilters([])
    setMinReputationOnly(false)
  }

  function openBorrowModal(resource) {
    setBorrowTarget(resource)
    setBorrowNote('')
  }

  function submitBorrowRequest(event) {
    event.preventDefault()
    if (!borrowTarget) return
    const targetTitle = borrowTarget.title
    setBorrowTarget(null)
    setToastState({
      open: true,
      message: `Borrow request prepared for "${targetTitle}" (backend submission pending).`,
    })
  }

  const activeFilterChips = [
    ...(minReputationOnly
      ? [
          {
            key: 'rep-4.5',
            label: '4.5 ★ & above',
            onRemove: () => setMinReputationOnly(false),
          },
        ]
      : []),
    ...availabilityFilters.map((val) => ({
      key: `avail-${val}`,
      label: val === 'available' ? 'Available now' : 'Due back this week',
      onRemove: () => toggleFilterItem(setAvailabilityFilters, val),
    })),
    ...yearFilters.map((yr) => ({
      key: `year-${yr}`,
      label: yr,
      onRemove: () => toggleFilterItem(setYearFilters, yr),
    })),
    ...departmentFilters.map((dept) => ({
      key: `dept-${dept}`,
      label: dept,
      onRemove: () => toggleFilterItem(setDepartmentFilters, dept),
    })),
  ]

  const activeSidebarFilterCount = activeFilterChips.length

  return (
    <>
      {/* Editorial Header */}
      <header className="flex flex-col gap-gutter-xs">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
          Campus Resource Catalog
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl text-pretty">
          Discover verified textbooks, handwritten notes, and study PDFs shared across campus.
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
            onChange={(event) => setSearchQuery(event.target.value)}
            onClear={() => setSearchQuery('')}
            placeholder="Search textbooks, PDFs, course codes, or peers..."
            ariaLabel="Search resources, courses, or peers"
          />
        </form>

        <div
          role="tablist"
          aria-label="Resource format"
          className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start lg:self-auto"
        >
          {[
            { id: 'all', label: `All (${formatCounts.all})`, icon: null },
            {
              id: 'digital',
              label: `Digital PDFs (${formatCounts.digital})`,
              icon: 'picture_as_pdf',
            },
            {
              id: 'physical',
              label: `Physical & Notes (${formatCounts.physical})`,
              icon: 'menu_book',
            },
          ].map((tab) => {
            const isSelected = selectedFormat === tab.id
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={isSelected}
                aria-pressed={isSelected}
                onClick={() => setSelectedFormat(tab.id)}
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
                <span className="tabular-nums whitespace-nowrap">{tab.label}</span>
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
              Filters{activeSidebarFilterCount > 0 ? ` (${activeSidebarFilterCount})` : ''}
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
              onChange={(event) => setSortBy(event.target.value)}
              className="rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface dark:text-dark-on-surface py-gutter-xs pl-gutter-sm pr-gutter-lg focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
            >
              <option value="reputation">Highest Reputation</option>
              <option value="available">Available Now</option>
              <option value="recent">Recently Shared</option>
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
            {[
              { value: 'available', label: 'Available now' },
              { value: 'due_soon', label: 'Due back this week' },
            ].map((option) => (
              <label key={option.value} className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={availabilityFilters.includes(option.value)}
                  onChange={() => toggleFilterItem(setAvailabilityFilters, option.value)}
                  className="rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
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
            {RESOURCE_ACADEMIC_YEARS.map((year) => (
              <label key={year} className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={yearFilters.includes(year)}
                  onChange={() => toggleFilterItem(setYearFilters, year)}
                  className="rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {year}
                </span>
              </label>
            ))}
          </div>

          {/* Department Filter */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <h3 className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Department
            </h3>
            {RESOURCE_DEPARTMENTS.map((dept) => (
              <label key={dept} className="flex items-center gap-gutter-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={departmentFilters.includes(dept)}
                  onChange={() => toggleFilterItem(setDepartmentFilters, dept)}
                  className="rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {dept}
                </span>
              </label>
            ))}
          </div>

          {/* Peer Reputation Filter */}
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
            <h3 className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Peer Reputation
            </h3>
            <label className="flex items-center gap-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                checked={minReputationOnly}
                onChange={(event) => setMinReputationOnly(event.target.checked)}
                className="rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                4.5 ★ &amp; above
              </span>
            </label>
          </div>
        </aside>

        {/* Catalog Feed */}
        <section aria-label="Shared resources" className="flex flex-col gap-gutter-md min-w-0">
          {/* Active Filters & Desktop Sort Bar */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {`Showing ${filteredResources.length} campus resource${
                  filteredResources.length === 1 ? '' : 's'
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
                onChange={(event) => setSortBy(event.target.value)}
                className="rounded-md border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low font-label text-label-md text-light-on-surface dark:text-dark-on-surface py-gutter-xs pl-gutter-sm pr-gutter-lg focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              >
                <option value="reputation">Highest Reputation</option>
                <option value="available">Available Now</option>
                <option value="recent">Recently Shared</option>
              </select>
            </div>
          </div>

          {/* Genuine Empty State when Search / Filters Match Zero Resources */}
          {filteredResources.length === 0 ? (
            <EmptyState
              icon="search_off"
              title="No matching resources"
              description="No textbooks, handwritten notes, or PDFs match your current search and filter selection."
              action={
                <Button variant="primary" size="md" onClick={resetAllFilters}>
                  Clear All Filters
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md items-stretch">
              {filteredResources.map((resource) => (
                <article
                  key={resource.id}
                  className="h-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary rounded-lg p-gutter-md shadow-card flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ease-state-change"
                >
                  <div className="flex flex-col gap-gutter-md">
                    {/* Top Row: Restrained Type + Availability */}
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        <span
                          className="material-symbols-outlined text-label-lg text-light-primary dark:text-dark-primary"
                          aria-hidden="true"
                        >
                          {resource.typeIcon}
                        </span>
                        {resource.typeLabel}
                      </span>
                      <StatusChip tone={resource.availabilityTone} mono>
                        {resource.availabilityLabel}
                      </StatusChip>
                    </div>

                    {/* Resource Body */}
                    <div className="flex items-start gap-gutter-sm">
                      {resource.coverImage ? (
                        <Link to={`/resources/${resource.id}`} className="shrink-0">
                          <ResourceCoverThumb src={resource.coverImage} alt={resource.coverAlt} />
                        </Link>
                      ) : null}
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <div className="flex items-center gap-gutter-xs flex-wrap">
                          <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">
                            {resource.courseCode}
                          </span>
                          <span className="text-light-outline-variant dark:text-dark-outline-variant">
                            ·
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {resource.editionOrMeta}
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
                        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                          {resource.summary}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <div className="flex items-center gap-gutter-sm min-w-0">
                        <span className="w-7 h-7 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-label text-label-sm shrink-0">
                          {resource.owner.initials}
                        </span>
                        <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {resource.owner.name}
                        </span>
                      </div>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                        {resource.owner.rating.toFixed(1)} ★ · {resource.owner.activityLabel}
                      </span>
                    </div>

                    {resource.format === 'digital' ? (
                      <div className="flex items-center gap-gutter-sm">
                        <Button
                          variant="icon"
                          size="md"
                          aria-label={`Ask AI Tutor about ${resource.title}`}
                          title="Ask AI Tutor"
                          className="text-light-primary dark:text-dark-primary hover:border-light-primary dark:hover:border-dark-primary"
                          onClick={() =>
                            setToastState({
                              open: true,
                              message: `AI Tutor for "${resource.title}" will be connected in the AI & PDF module.`,
                            })
                          }
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            auto_awesome
                          </span>
                        </Button>
                        <Link
                          to={`/resources/${resource.id}`}
                          className="flex-1 inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high font-label text-label-md transition-colors duration-state-change ease-state-change"
                        >
                          Open PDF
                        </Link>
                      </div>
                    ) : resource.availability === 'due_soon' ? (
                      <Button
                        variant="secondary"
                        fullWidth
                        onClick={() => openBorrowModal(resource)}
                      >
                        Join Waitlist
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        fullWidth
                        onClick={() => openBorrowModal(resource)}
                      >
                        Request Borrow
                      </Button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Borrow Request Modal */}
      <Modal
        open={Boolean(borrowTarget)}
        onClose={() => setBorrowTarget(null)}
        title="Request Borrow"
        subtitle={
          borrowTarget
            ? `${borrowTarget.title} · Lender: ${borrowTarget.owner.name} (${borrowTarget.editionOrMeta})`
            : ''
        }
      >
        <form onSubmit={submitBorrowRequest} className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Pickup date
              </span>
              <input
                type="date"
                value={pickupDate}
                onChange={(event) => setPickupDate(event.target.value)}
                required
                className="rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Return date
              </span>
              <input
                type="date"
                value={returnDate}
                onChange={(event) => setReturnDate(event.target.value)}
                required
                className="rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Private message to lender
            </span>
            <textarea
              rows={3}
              value={borrowNote}
              onChange={(event) => setBorrowNote(event.target.value)}
              placeholder="Hi! Can we meet near the Engineering Quad after 2 PM?"
              className="rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
            />
          </label>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Button variant="secondary" onClick={() => setBorrowTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Send Request
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Toast */}
      <Toast
        open={toastState.open}
        message={toastState.message}
        onClose={() => setToastState({ open: false, message: '' })}
      />
    </>
  )
}
