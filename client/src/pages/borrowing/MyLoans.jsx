import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { EmptyState } from '../../components/common/EmptyState'
import { SearchInput } from '../../components/common/SearchInput'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import {
  computeLoanSummary,
  getIncomingBorrowRequests,
  getOutgoingLoans,
  getSharedResourcesByStudent,
  getStatusTone,
  updateIncomingRequestStatus,
  updateOutgoingLoanStatus,
} from '../../routes/services/borrowingService'

function CoverThumb({ src, alt, fallbackIcon = 'menu_book', tone = 'secondary' }) {
  const [failed, setFailed] = useState(false)

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className="w-12 aspect-[3/4] object-cover rounded border border-light-outline-variant dark:border-dark-outline-variant shrink-0 bg-light-surface-container dark:bg-dark-surface-container"
      />
    )
  }

  const toneClass =
    tone === 'primary'
      ? 'bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container'
      : 'bg-light-tertiary-container dark:bg-dark-tertiary-container text-light-on-tertiary-container dark:text-dark-on-tertiary-container'

  return (
    <span
      className={`w-12 h-12 rounded-md inline-flex items-center justify-center shrink-0 ${toneClass}`}
    >
      <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
        {fallbackIcon}
      </span>
    </span>
  )
}

export default function MyLoans() {
  const navigate = useNavigate()
  const [activityView, setActivityView] = useState('loans')
  const [loanFilter, setLoanFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [sortBy, setSortBy] = useState('due-asc')
  const [simulateEmpty, setSimulateEmpty] = useState(false)

  const [outgoingLoans, setOutgoingLoans] = useState(() => getOutgoingLoans())
  const [incomingRequests, setIncomingRequests] = useState(() =>
    getIncomingBorrowRequests(),
  )
  const sharedResources = useMemo(() => getSharedResourcesByStudent(), [])

  const [confirmState, setConfirmState] = useState(null)
  const [toastState, setToastState] = useState({ open: false, message: '' })

  useEffect(() => {
    document.title = 'AccessHub — My Loans & Shared Resources'
  }, [])

  useEffect(() => {
    if (!toastState.open) return undefined
    const timer = setTimeout(() => {
      setToastState({ open: false, message: '' })
    }, 3500)
    return () => clearTimeout(timer)
  }, [toastState.open])

  const summary = useMemo(() => computeLoanSummary(outgoingLoans), [outgoingLoans])
  const pendingIncomingCount = useMemo(
    () => incomingRequests.filter((r) => r.status === 'Requested').length,
    [incomingRequests],
  )

  const filterCounts = useMemo(
    () => ({
      all: outgoingLoans.length,
      active: outgoingLoans.filter((l) => l.group === 'active' && l.status !== 'Overdue').length,
      pending: outgoingLoans.filter((l) => l.group === 'pending').length,
      overdue: outgoingLoans.filter((l) => l.status === 'Overdue').length,
      completed: outgoingLoans.filter((l) => l.group === 'completed').length,
    }),
    [outgoingLoans],
  )

  const filteredLoans = useMemo(() => {
    if (simulateEmpty) return []
    const q = searchQuery.trim().toLowerCase()

    const matches = outgoingLoans.filter((loan) => {
      if (loanFilter === 'overdue' && loan.status !== 'Overdue') return false
      if (
        loanFilter === 'active' &&
        (loan.group !== 'active' || loan.status === 'Overdue')
      ) {
        return false
      }
      if (loanFilter === 'pending' && loan.group !== 'pending') return false
      if (loanFilter === 'completed' && loan.group !== 'completed') return false

      if (!q) return true
      return (
        loan.title.toLowerCase().includes(q) ||
        loan.course.toLowerCase().includes(q) ||
        loan.counterparty.name.toLowerCase().includes(q) ||
        loan.status.toLowerCase().includes(q) ||
        loan.id.toLowerCase().includes(q)
      )
    })

    return matches.slice().sort((a, b) => {
      if (sortBy === 'due-asc') return a.dueDate.localeCompare(b.dueDate)
      if (sortBy === 'borrow-desc') return b.borrowDate.localeCompare(a.borrowDate)
      if (sortBy === 'title-asc') return a.title.localeCompare(b.title)
      return a.status.localeCompare(b.status)
    })
  }, [outgoingLoans, simulateEmpty, loanFilter, searchQuery, sortBy])

  function handleConfirmDialog() {
    if (!confirmState) return

    if (confirmState.kind === 'request-return') {
      const updated = updateOutgoingLoanStatus(confirmState.item.id, 'Return Pending', {
        dueNote: 'Return confirmation pending',
        returnConfirmed: { borrower: true, lender: false },
      })
      setOutgoingLoans(updated)
      setToastState({
        open: true,
        message: `Return confirmation initiated for "${confirmState.item.title}".`,
      })
    } else if (confirmState.kind === 'cancel-request') {
      const updated = updateOutgoingLoanStatus(confirmState.item.id, 'Completed', {
        dueNote: 'Cancelled by borrower',
      })
      setOutgoingLoans(updated)
      setToastState({
        open: true,
        message: `Borrow request "${confirmState.item.title}" cancelled locally.`,
      })
    } else if (confirmState.kind === 'accept-incoming') {
      const updated = updateIncomingRequestStatus(confirmState.item.id, 'Accepted')
      setIncomingRequests(updated)
      setToastState({
        open: true,
        message: `Accepted borrow request from ${confirmState.item.counterparty.name}.`,
      })
    } else if (confirmState.kind === 'decline-incoming') {
      const updated = updateIncomingRequestStatus(confirmState.item.id, 'Declined')
      setIncomingRequests(updated)
      setToastState({
        open: true,
        message: `Declined borrow request from ${confirmState.item.counterparty.name}.`,
      })
    }

    setConfirmState(null)
  }

  function resetFiltersAndEmpty() {
    setSimulateEmpty(false)
    setSearchQuery('')
    setLoanFilter('all')
  }

  return (
    <>
      {/* Page Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Loans &amp; Shared Resources
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-prose text-pretty">
            Manage resources you borrow as a Borrower and resources you share as a Lender—all from one student account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          {summary.overdue > 0 || pendingIncomingCount > 0 ? (
            <div className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error dark:border-dark-error">
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                warning
              </span>
              <span className="font-label text-label-md tabular-nums">
                {summary.overdue} overdue · {pendingIncomingCount} incoming request
                {pendingIncomingCount === 1 ? '' : 's'}
              </span>
            </div>
          ) : null}

          {activityView === 'loans' ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setSimulateEmpty((prev) => !prev)}
            >
              {simulateEmpty ? 'Show Sample Loans' : 'Preview Empty State'}
            </Button>
          ) : null}

          <Link
            to="/discover"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-md transition-colors duration-state-change ease-state-change"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              explore
            </span>
            <span>Browse Catalog</span>
          </Link>
        </div>
      </div>

      {/* Unified Student Activity Switcher (My Loans / Borrowing Requests / My Shared Resources) */}
      <div
        role="tablist"
        aria-label="Student borrowing and lending views"
        className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant self-start"
      >
        {[
          { id: 'loans', label: `My Loans (${outgoingLoans.length})` },
          { id: 'requests', label: `Borrowing Requests (${incomingRequests.length})` },
          { id: 'shared', label: `My Shared Resources (${sharedResources.length})` },
        ].map((tab) => {
          const selected = activityView === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActivityView(tab.id)}
              className={`px-gutter-md py-gutter-xs rounded font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change ${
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

      {/* TAB 1: OUTGOING LOANS (YOUR ROLE: BORROWER) */}
      {activityView === 'loans' ? (
        <>
          {/* Summary Cards (4 Metrics) */}
          <section aria-label="Loan summary" className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
            <div className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Active Loans
                </span>
                <span
                  className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                >
                  book
                </span>
              </div>
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {summary.active}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                In progress or accepted
              </span>
            </div>

            <div className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Pending Requests
                </span>
                <span
                  className="material-symbols-outlined text-title-md text-warning dark:text-warning-container"
                  aria-hidden="true"
                >
                  schedule
                </span>
              </div>
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {summary.pending}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Awaiting lender response
              </span>
            </div>

            <div className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Returned Resources
                </span>
                <span
                  className="material-symbols-outlined text-title-md text-success dark:text-success-container"
                  aria-hidden="true"
                >
                  task_alt
                </span>
              </div>
              <span className="font-headline text-headline-md text-success dark:text-success-container tabular-nums">
                {summary.returned}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                Completed peer returns
              </span>
            </div>

            <div className="p-gutter-md rounded-lg bg-light-error-container dark:bg-dark-error-container border border-light-error dark:border-dark-error flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-light-on-error-container dark:text-dark-on-error-container">
                  Overdue Loans
                </span>
                <span
                  className="material-symbols-outlined text-title-md text-light-error dark:text-dark-error"
                  aria-hidden="true"
                >
                  warning
                </span>
              </div>
              <span className="font-headline text-headline-md text-light-error dark:text-dark-error tabular-nums">
                {summary.overdue}
              </span>
              <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">
                {summary.overdue > 0 ? 'Action needed immediately' : 'No overdue items'}
              </span>
            </div>
          </section>

          {/* Overdue & Due-Date Reminder Banners */}
          {!simulateEmpty && summary.overdue > 0 ? (
            <section aria-label="Due date reminders" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <AlertBanner
                tone="error"
                title="Overdue: Linear Algebra & Matrix Theory"
                message="Due Dec 02 (5 days overdue). Coordinate return with Lucas Chen to protect your punctuality rating."
                action={
                  <Link
                    to="/loans/LN-4091"
                    className="shrink-0 px-gutter-sm py-gutter-xs rounded bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-sm"
                  >
                    View Details
                  </Link>
                }
              />

              <AlertBanner
                tone="warning"
                icon="notifications_active"
                title="Active Loan: Introduction to Algorithms"
                message="Due Dec 22. Confirm return handover details with Maya Krishnan."
                action={
                  <Link
                    to="/loans/TXN-4082"
                    className="shrink-0 px-gutter-sm py-gutter-xs rounded bg-warning text-on-warning font-label text-label-sm"
                  >
                    View Details
                  </Link>
                }
              />
            </section>
          ) : null}

          {/* Filter Tabs, Search & Sort Controls */}
          <section
            aria-label="Filter and search loans"
            className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
          >
            <div
              role="tablist"
              aria-label="Loan status filter"
              className="inline-flex flex-wrap p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant self-start"
            >
              {[
                { id: 'all', label: `All (${filterCounts.all})` },
                { id: 'active', label: `Active (${filterCounts.active})` },
                { id: 'pending', label: `Pending (${filterCounts.pending})` },
                { id: 'overdue', label: `Overdue (${filterCounts.overdue})` },
                { id: 'completed', label: `Completed (${filterCounts.completed})` },
              ].map((tab) => {
                const selected = loanFilter === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setLoanFilter(tab.id)}
                    className={`px-gutter-md py-gutter-xs rounded font-label text-label-md tabular-nums whitespace-nowrap transition-colors duration-state-change ease-state-change ${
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

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              <SearchInput
                id="loan-search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                onClear={() => setSearchQuery('')}
                placeholder="Search title, course, or lender..."
                className="flex-1 sm:w-72"
              />

              <select
                id="loan-sort"
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value)}
                aria-label="Sort loans"
                className="rounded border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface py-gutter-xs"
              >
                <option value="due-asc">Sort: Due Date (Soonest)</option>
                <option value="borrow-desc">Sort: Borrow Date (Newest)</option>
                <option value="title-asc">Sort: Resource Title (A–Z)</option>
                <option value="status">Sort: Status</option>
              </select>
            </div>
          </section>

          {/* Empty State */}
          {filteredLoans.length === 0 ? (
            <EmptyState
              dashed
              icon="menu_book"
              title={simulateEmpty ? 'No borrowing history yet' : 'No loans match your search'}
              description={
                simulateEmpty
                  ? 'When you request a textbook, handwritten notebook, or study guide from a peer, your active loans and return timelines will appear here.'
                  : 'Try clearing your search query or switching to the All tab.'
              }
              action={
                <>
                  <Link
                    to="/discover"
                    className="px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
                  >
                    Browse Campus Catalog
                  </Link>
                  <Button variant="secondary" onClick={resetFiltersAndEmpty}>
                    Show All Loans
                  </Button>
                </>
              }
            />
          ) : (
            <>
              {/* Desktop Table View */}
              <section
                aria-label="Loans table"
                className="hidden md:block bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden"
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
                        <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Resource
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Owner / Lender
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Borrowed
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Due Date
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Status
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {filteredLoans.map((loan) => (
                        <tr
                          key={loan.id}
                          className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change ease-state-change"
                        >
                          <td className="px-gutter-md py-gutter-md">
                            <div className="flex flex-col gap-gutter-xs">
                              <Link
                                to={`/resources/${loan.resourceId}`}
                                className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline"
                              >
                                {loan.title}
                              </Link>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {loan.course} · {loan.id}
                              </span>
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-md">
                            <div className="flex items-center gap-gutter-xs">
                              <span className="w-7 h-7 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-label text-label-sm shrink-0">
                                {loan.counterparty.initials}
                              </span>
                              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                                {loan.counterparty.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {loan.borrowLabel}
                          </td>
                          <td className="px-gutter-md py-gutter-md">
                            <div className="flex flex-col">
                              <span
                                className={`font-mono text-mono-sm tabular-nums ${
                                  loan.status === 'Overdue'
                                    ? 'text-light-error dark:text-dark-error font-medium'
                                    : 'text-light-on-surface dark:text-dark-on-surface'
                                }`}
                              >
                                {loan.dueLabel}
                              </span>
                              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {loan.dueNote}
                              </span>
                            </div>
                          </td>
                          <td className="px-gutter-md py-gutter-md">
                            <StatusChip tone={getStatusTone(loan.status)}>{loan.status}</StatusChip>
                          </td>
                          <td className="px-gutter-md py-gutter-md text-right">
                            <div className="inline-flex items-center justify-end gap-gutter-xs">
                              {loan.status === 'Active' || loan.status === 'Overdue' ? (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() =>
                                    setConfirmState({
                                      kind: 'request-return',
                                      item: loan,
                                      title: 'Initiate Return Confirmation',
                                      description: `Mark "${loan.title}" as Return Pending and notify ${loan.counterparty.name}?`,
                                      confirmLabel: 'Request Return',
                                      confirmVariant: 'primary',
                                    })
                                  }
                                >
                                  Request Return
                                </Button>
                              ) : null}

                              {loan.status === 'Requested' || loan.status === 'Accepted' ? (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  className="border-light-error dark:border-dark-error text-light-error dark:text-dark-error"
                                  onClick={() =>
                                    setConfirmState({
                                      kind: 'cancel-request',
                                      item: loan,
                                      title: 'Cancel Borrow Request',
                                      description: `Cancel your borrow request for "${loan.title}" with ${loan.counterparty.name}?`,
                                      confirmLabel: 'Cancel Request',
                                      confirmVariant: 'danger',
                                    })
                                  }
                                >
                                  Cancel Request
                                </Button>
                              ) : null}

                              <Link
                                to={`/loans/${loan.id}`}
                                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline font-label text-label-sm"
                              >
                                View Details
                              </Link>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Mobile Card View */}
              <section aria-label="Loans list" className="md:hidden flex flex-col gap-gutter-sm">
                {filteredLoans.map((loan) => (
                  <article
                    key={loan.id}
                    className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
                  >
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <Link
                          to={`/resources/${loan.resourceId}`}
                          className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:underline"
                        >
                          {loan.title}
                        </Link>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {loan.course}
                        </span>
                      </div>
                      <StatusChip tone={getStatusTone(loan.status)} className="shrink-0">
                        {loan.status}
                      </StatusChip>
                    </div>

                    <div className="grid grid-cols-3 gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Lender
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {loan.counterparty.name}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Borrowed
                        </span>
                        <span className="font-mono text-mono-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                          {loan.borrowLabel}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Due
                        </span>
                        <span
                          className={`font-mono text-mono-sm tabular-nums ${
                            loan.status === 'Overdue'
                              ? 'text-light-error dark:text-dark-error'
                              : 'text-light-on-surface dark:text-dark-on-surface'
                          }`}
                        >
                          {loan.dueLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-gutter-xs pt-gutter-xs">
                      {loan.status === 'Active' || loan.status === 'Overdue' ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() =>
                            setConfirmState({
                              kind: 'request-return',
                              item: loan,
                              title: 'Initiate Return Confirmation',
                              description: `Mark "${loan.title}" as Return Pending and notify ${loan.counterparty.name}?`,
                              confirmLabel: 'Request Return',
                              confirmVariant: 'primary',
                            })
                          }
                        >
                          Request Return
                        </Button>
                      ) : null}

                      <Link
                        to={`/loans/${loan.id}`}
                        className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
                      >
                        View Details
                      </Link>
                    </div>
                  </article>
                ))}
              </section>
            </>
          )}
        </>
      ) : null}

      {/* TAB 2: INCOMING BORROWING REQUESTS (YOUR ROLE: LENDER) */}
      {activityView === 'requests' ? (
        <section aria-label="Incoming borrowing requests" className="flex flex-col gap-gutter-md">
          {incomingRequests.length === 0 ? (
            <EmptyState
              icon="inbox"
              title="No incoming borrow requests"
              description="When peers request to borrow your listed physical textbooks or handwritten notes, their requests will appear here."
            />
          ) : (
            incomingRequests.map((req) => (
              <article
                key={req.id}
                className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md"
              >
                <div className="flex items-start gap-gutter-md min-w-0">
                  <CoverThumb
                    src={req.coverImage}
                    alt={`Front cover of ${req.title}`}
                    fallbackIcon="edit_note"
                    tone="tertiary"
                  />
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex flex-wrap items-center gap-gutter-sm">
                      <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        <Link
                          to={`/resources/${req.resourceId}`}
                          className="hover:text-light-primary dark:hover:text-dark-primary hover:underline"
                        >
                          {req.title}
                        </Link>
                      </h2>
                      <StatusChip tone="secondary" mono>
                        Your Role: Lender
                      </StatusChip>
                      <StatusChip
                        tone={
                          req.status === 'Accepted'
                            ? 'success'
                            : req.status === 'Declined'
                              ? 'error'
                              : 'warning'
                        }
                        mono
                      >
                        {req.status === 'Requested' ? 'Awaiting Your Approval' : req.status}
                      </StatusChip>
                    </div>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      Borrower: {req.counterparty.name} ({req.counterparty.rating.toFixed(1)} ★) ·
                      Requested {req.requestedDateLabel} · Proposed Dates: {req.proposedWindowLabel}
                    </p>
                    {req.message ? (
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        &ldquo;{req.message}&rdquo;
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() =>
                      navigate(`/messages?tx=${encodeURIComponent(req.id)}`, {
                        state: { transaction: req },
                      })
                    }
                  >
                    Message Borrower
                  </Button>

                  <Link
                    to={`/loans/${req.id}`}
                    className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline font-label text-label-md"
                  >
                    View Details
                  </Link>

                  {req.status === 'Requested' ? (
                    <>
                      <Button
                        variant="secondary"
                        size="md"
                        className="border-light-error dark:border-dark-error text-light-error dark:text-dark-error"
                        onClick={() =>
                          setConfirmState({
                            kind: 'decline-incoming',
                            item: req,
                            title: 'Decline Borrow Request',
                            description: `Decline ${req.counterparty.name}'s request for "${req.title}"?`,
                            confirmLabel: 'Decline Request',
                            confirmVariant: 'danger',
                          })
                        }
                      >
                        Decline
                      </Button>
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() =>
                          setConfirmState({
                            kind: 'accept-incoming',
                            item: req,
                            title: 'Accept Borrow Request',
                            description: `Approve ${req.counterparty.name}'s borrow request for "${req.title}" (${req.proposedWindowLabel})?`,
                            confirmLabel: 'Accept Request',
                            confirmVariant: 'primary',
                          })
                        }
                      >
                        Accept Request
                      </Button>
                    </>
                  ) : null}
                </div>
              </article>
            ))
          )}
        </section>
      ) : null}

      {/* TAB 3: MY SHARED RESOURCES (CONTRIBUTED BY YOU AS LENDER) */}
      {activityView === 'shared' ? (
        <section aria-label="My shared resources" className="flex flex-col gap-gutter-md">
          {sharedResources.map((item) => (
            <article
              key={item.id}
              className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md"
            >
              <div className="flex items-start gap-gutter-md min-w-0">
                <CoverThumb
                  src={item.coverImage}
                  alt={`Front cover of ${item.title}`}
                  fallbackIcon={item.format === 'digital' ? 'picture_as_pdf' : 'edit_note'}
                  tone={item.format === 'digital' ? 'primary' : 'tertiary'}
                />
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      <Link
                        to={`/resources/${item.id}`}
                        className="hover:text-light-primary dark:hover:text-dark-primary hover:underline"
                      >
                        {item.title}
                      </Link>
                    </h2>
                    <StatusChip tone="success" mono>
                      {item.statusLabel}
                    </StatusChip>
                  </div>
                  <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {item.metaLine}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                <Link
                  to={`/resources/${item.id}`}
                  className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface hover:border-light-outline dark:hover:border-dark-outline font-label text-label-md"
                >
                  {item.actionLabel}
                </Link>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirmDialog}
        title={confirmState?.title || 'Confirm Action'}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        confirmVariant={confirmState?.confirmVariant || 'primary'}
      />

      <Toast
        open={toastState.open}
        message={toastState.message}
        onClose={() => setToastState({ open: false, message: '' })}
      />
    </>
  )
}
