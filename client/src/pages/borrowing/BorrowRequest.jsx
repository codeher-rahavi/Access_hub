import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { StatusChip } from '../../components/common/StatusChip'
import { createLocalBorrowRequest } from '../../routes/services/borrowingService'
import { getMockResourceById } from '../../routes/services/resourcesService'

const DURATION_OPTIONS = [7, 14, 21]

function computeReturnDate(days) {
  const base = new Date('2026-12-08T00:00:00')
  base.setDate(base.getDate() + days)
  return base.toISOString().slice(0, 10)
}

export default function BorrowRequest() {
  const { id } = useParams()
  const resource = useMemo(() => getMockResourceById(id), [id])

  const [durationDays, setDurationDays] = useState(14)
  const [returnDate, setReturnDate] = useState(() => computeReturnDate(14))
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [submittedTx, setSubmittedTx] = useState(null)

  useEffect(() => {
    document.title = resource
      ? `AccessHub — Borrow Request · ${resource.title}`
      : 'AccessHub — Borrow Request'
  }, [resource])

  if (!resource) {
    return (
      <div className="w-full max-w-5xl mx-auto flex flex-col gap-gutter-lg">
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
          description="We could not find the resource you are trying to borrow."
          action={
            <Link
              to="/discover"
              className="px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
            >
              Browse Catalog
            </Link>
          }
        />
      </div>
    )
  }

  function handleSelectDuration(days) {
    setDurationDays(days)
    setReturnDate(computeReturnDate(days))
    if (submittedTx) setSubmittedTx(null)
  }

  function handleSubmit(event) {
    event.preventDefault()
    if (!returnDate) {
      setFormError('Please select a proposed return date.')
      return
    }
    if (!message.trim()) {
      setFormError('Please include a brief pickup or request message for the lender.')
      return
    }

    setFormError('')
    const created = createLocalBorrowRequest({
      resource,
      durationDays,
      returnDate,
      message: message.trim(),
    })
    setSubmittedTx(created)
  }

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-gutter-lg">
      <div>
        <Link
          to={`/resources/${resource.id}`}
          className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Resource Detail</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-gutter-lg items-start">
        {/* Request Form */}
        <section
          aria-labelledby="borrow-request-heading"
          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <header className="flex flex-col gap-gutter-xs">
            <h1
              id="borrow-request-heading"
              className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance"
            >
              Request to Borrow
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Propose your borrowing duration and return date. Once accepted, you can coordinate handover in private messaging.
            </p>
          </header>

          {formError ? <AlertBanner tone="error" message={formError} /> : null}

          <form id="borrow-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            {/* Proposed Borrowing Duration */}
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Proposed borrowing duration
              </span>
              <div className="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm" role="group" aria-label="Borrowing duration">
                {DURATION_OPTIONS.map((days) => {
                  const selected = durationDays === days
                  return (
                    <button
                      key={days}
                      type="button"
                      onClick={() => handleSelectDuration(days)}
                      aria-pressed={selected}
                      className={`py-gutter-sm px-gutter-xs sm:px-gutter-md min-h-[44px] rounded border font-label text-label-md tabular-nums whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                        selected
                          ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                          : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline'
                      }`}
                    >
                      {days} days
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Proposed Return Date */}
            <label htmlFor="return-date-input" className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Proposed return date
              </span>
              <input
                id="return-date-input"
                type="date"
                required
                value={returnDate}
                onChange={(event) => {
                  setReturnDate(event.target.value)
                  if (formError) setFormError('')
                }}
                className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                Assumes handover on Dec 8, 2026
              </span>
            </label>

            {/* Request Message */}
            <label htmlFor="request-message-input" className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Request message
              </span>
              <textarea
                id="request-message-input"
                rows={4}
                required
                value={message}
                onChange={(event) => {
                  setMessage(event.target.value)
                  if (formError) setFormError('')
                }}
                placeholder={`Hi ${resource.owner.name.split(' ')[0]}! I'm taking ${resource.courseCode} this semester and would love to borrow this resource. Can we meet near the Engineering Quad tomorrow afternoon?`}
                className="w-full rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
            </label>

            {/* Submit & Cancel */}
            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-end gap-gutter-sm">
              <Link
                to={`/resources/${resource.id}`}
                className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low font-label text-label-lg"
              >
                Cancel
              </Link>
              <Button type="submit" variant="primary" size="lg">
                Submit Request
              </Button>
            </div>
          </form>

          {/* Submitted Confirmation State */}
          {submittedTx ? (
            <AlertBanner
              tone="success"
              message={`Borrow request prepared locally (${submittedTx.id}) — Status: Requested. Backend submission is not connected yet.`}
              action={
                <Link
                  to={`/loans/${submittedTx.id}`}
                  className="font-label text-label-md underline whitespace-nowrap"
                >
                  View Borrowing Details
                </Link>
              }
            />
          ) : null}
        </section>

        {/* Right Summary Card */}
        <aside className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <StatusChip tone="secondary" icon={resource.typeIcon} className="self-start">
            {resource.typeLabel}
          </StatusChip>

          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              <Link
                to={`/resources/${resource.id}`}
                className="hover:text-light-primary dark:hover:text-dark-primary hover:underline"
              >
                {resource.title}
              </Link>
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {resource.courseCode} · {resource.attr2Value}
            </p>
          </div>

          <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <span className="w-8 h-8 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-label text-label-sm shrink-0">
                {resource.owner.initials}
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  {resource.owner.name}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {resource.owner.rating.toFixed(1)} ★ · {resource.owner.activityLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex items-start gap-gutter-sm">
            <span
              className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary shrink-0"
              aria-hidden="true"
            >
              verified_user
            </span>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Both lender and borrower confirm physical handover and return to protect peer reputation.
            </p>
          </div>
        </aside>
      </div>
    </div>
  )
}
