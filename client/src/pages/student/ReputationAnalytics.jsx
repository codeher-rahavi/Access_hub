import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState } from '../../components/common/EmptyState'
import { SearchInput } from '../../components/common/SearchInput'
import { StatusChip } from '../../components/common/StatusChip'
import { getStatusTone } from '../../routes/services/borrowingService'
import { getReputationAnalytics } from '../../routes/services/studentProfileService'

const DATE_RANGES = [
  { id: '30d', label: 'Last 30 Days' },
  { id: 'semester', label: 'This Semester' },
  { id: 'all', label: 'All Time' },
]

export default function ReputationAnalytics() {
  const [range, setRange] = useState('semester')
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    document.title = 'AccessHub — Personal Borrowing & Reputation Analytics'
  }, [])

  const analytics = useMemo(() => getReputationAnalytics(range), [range])

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return analytics.transactions
    return analytics.transactions.filter(
      (item) =>
        item.resource.toLowerCase().includes(q) ||
        item.counterpartyLabel.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q),
    )
  }, [analytics.transactions, searchQuery])

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Page Header & Date Range Filter */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Personal Borrowing &amp; Reputation
            </h1>
            <StatusChip tone="warning" icon="visibility">
              Mock Data Preview
            </StatusChip>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Track your peer reputation scores, lending activity, and verified transaction history.
          </p>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant self-start md:self-auto"
          role="group"
          aria-label="Date range"
        >
          {DATE_RANGES.map((opt) => {
            const selected = range === opt.id
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-md transition-colors duration-state-change ease-state-change ${
                  selected
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {opt.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* SECTION 1: MY REPUTATION */}
      <section aria-labelledby="reputation-heading" className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h2
            id="reputation-heading"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            1. My Reputation
          </h2>
          <StatusChip tone="success" mono>
            {analytics.overallBadge}
          </StatusChip>
        </div>

        {/* Separate Condition & Punctuality Score Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Resource Condition Score
                </span>
                <span className="font-headline text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                  {analytics.conditionScore}
                </span>
              </div>
              <span
                className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                verified
              </span>
            </header>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              {analytics.conditionBreakdown.map((item) => (
                <div
                  key={item.label}
                  className={`p-gutter-sm rounded flex flex-col ${item.boxClass}`}
                >
                  <span className="font-mono text-title-md tabular-nums">{item.count}</span>
                  <span className="font-label text-label-sm">{item.label}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Return Punctuality Score
                </span>
                <span className="font-headline text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
                  {analytics.punctualityScore}
                </span>
              </div>
              <span
                className="material-symbols-outlined text-headline-md text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                schedule
              </span>
            </header>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              {analytics.punctualityBreakdown.map((item) => (
                <div
                  key={item.label}
                  className={`p-gutter-sm rounded flex flex-col ${item.boxClass}`}
                >
                  <span className="font-mono text-title-md tabular-nums">{item.count}</span>
                  <span className="font-label text-label-sm">{item.label}</span>
                </div>
              ))}
            </div>
          </article>
        </div>

        {/* Disputed Record & Appeal Status + Recent Rating History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
          <article className="bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container border border-light-error dark:border-dark-error rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-md">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    gavel
                  </span>
                  Disputed Record · TXN-3994
                </span>
                <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-error dark:text-dark-error font-mono text-mono-sm">
                  Appeal Under Review
                </span>
              </div>
              <h3 className="font-headline text-title-md">
                Organic Chemistry Lab Manual (BIO 204)
              </h3>
              <p className="font-body text-body-md text-pretty">
                Lender marked condition as <strong>Damaged</strong> (water crease on back cover). Appeal with pre-handover photos was submitted on Nov 29.
              </p>
            </div>
            <span className="font-mono text-mono-sm tabular-nums">
              Disputed Nov 28, 2026 · Excluded from score while under review
            </span>
          </article>

          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-sm">
            <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Recent Rating History
            </h3>
            <ul className="flex flex-col gap-gutter-sm pt-gutter-xs">
              {analytics.recentRatings.map((item) => (
                <li
                  key={item.title}
                  className="p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-xs sm:gap-gutter-sm"
                >
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                      {item.title}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.quote}
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-success dark:text-success-container shrink-0 tabular-nums">
                    {item.badge}
                  </span>
                </li>
              ))}
            </ul>
          </article>
        </div>
      </section>

      {/* SECTION 2: BORROWING & LENDING ANALYTICS */}
      <section aria-labelledby="analytics-heading" className="flex flex-col gap-gutter-md">
        <h2
          id="analytics-heading"
          className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
        >
          2. Borrowing &amp; Lending Analytics
        </h2>

        {/* Top KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-gutter-md">
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Resources Borrowed
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {analytics.metrics.borrowedTotal}
            </span>
          </div>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Resources Lent
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {analytics.metrics.lentTotal}
            </span>
          </div>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Active / Completed
            </span>
            <span className="font-headline text-headline-lg text-light-primary dark:text-dark-primary tabular-nums">
              {analytics.metrics.activeCompleted}
            </span>
          </div>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Overdue
            </span>
            <span className="font-headline text-headline-lg text-light-error dark:text-dark-error tabular-nums">
              {analytics.metrics.overdueCount}
            </span>
          </div>

          <div className="col-span-2 lg:col-span-1 bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Completion Rate
            </span>
            <span className="font-headline text-headline-lg text-success dark:text-success-container tabular-nums">
              {analytics.metrics.completionRate}
            </span>
          </div>
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Borrowing vs. Lending Over Time
              </h3>
              <div className="flex items-center gap-gutter-md">
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  <span className="w-3 h-3 rounded-sm bg-light-primary dark:bg-dark-primary inline-block" />{' '}
                  Borrowed
                </span>
                <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  <span className="w-3 h-3 rounded-sm bg-light-secondary dark:bg-dark-secondary inline-block" />{' '}
                  Lent
                </span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-gutter-sm sm:gap-gutter-md items-end h-44 pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
              {analytics.metrics.trends.map((point) => (
                <div
                  key={point.month}
                  className="flex flex-col items-center gap-gutter-xs h-full justify-end"
                >
                  <div className="flex items-end gap-gutter-xs h-32">
                    <div
                      className="w-4 sm:w-6 bg-light-primary dark:bg-dark-primary rounded-t"
                      style={{ height: `${point.borrowedPct}%` }}
                      title={`${point.month} Borrowed: ${point.borrowed}`}
                    />
                    <div
                      className="w-4 sm:w-6 bg-light-secondary dark:bg-dark-secondary rounded-t"
                      style={{ height: `${point.lentPct}%` }}
                      title={`${point.month} Lent: ${point.lent}`}
                    />
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {point.month}
                  </span>
                </div>
              ))}
            </div>
          </article>

          <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md">
            <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Most Frequently Borrowed Categories
            </h3>
            <div className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              {analytics.categories.map((cat) => (
                <div key={cat.name} className="flex flex-col gap-gutter-xs">
                  <div className="flex justify-between font-label text-label-md">
                    <span className="text-light-on-surface dark:text-dark-on-surface">
                      {cat.name}
                    </span>
                    <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {cat.label}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                    <div
                      className={`h-2.5 rounded-full ${cat.barClass}`}
                      style={{ width: `${cat.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>

      {/* SECTION 3: TRANSACTION HISTORY */}
      <section aria-labelledby="history-heading" className="flex flex-col gap-gutter-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <h2
            id="history-heading"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            3. Transaction History
          </h2>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            onClear={() => setSearchQuery('')}
            placeholder="Filter by resource or peer..."
            ariaLabel="Search transaction history"
            className="w-full sm:w-80"
          />
        </div>

        {filteredTransactions.length === 0 ? (
          <EmptyState
            icon="search_off"
            title="No matching transactions"
            description="Try a different resource title, peer name, or clear the search input."
          />
        ) : (
          <>
            {/* Mobile Transaction History Cards (< md) */}
            <div className="md:hidden flex flex-col gap-gutter-sm">
              {filteredTransactions.map((tx) => (
                <article
                  key={tx.id}
                  className={`rounded-lg p-gutter-md flex flex-col gap-gutter-xs border ${
                    tx.isDisputed
                      ? 'bg-light-error-container/40 dark:bg-dark-error-container/40 border-light-error dark:border-dark-error'
                      : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <Link
                      to={tx.linkTo}
                      className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:underline"
                    >
                      {tx.resource}
                    </Link>
                    <StatusChip tone={getStatusTone(tx.status)} mono>
                      {tx.status}
                    </StatusChip>
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {tx.counterpartyLabel} · {tx.txDate} · {tx.dueOrReturned}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Condition: {tx.condition} · Punctuality: {tx.punctuality}
                  </span>
                </article>
              ))}
            </div>

            {/* Desktop Transaction History Table (md+) */}
            <div className="hidden md:block bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
                    <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Resource
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Owner / Borrower
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Tx Date
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Due / Returned
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Status
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Condition
                    </th>
                    <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Punctuality
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {filteredTransactions.map((tx) => (
                    <tr
                      key={tx.id}
                      className={
                        tx.isDisputed
                          ? 'bg-light-error-container/40 dark:bg-dark-error-container/40'
                          : ''
                      }
                    >
                      <td className="py-gutter-md px-gutter-md font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        <Link to={tx.linkTo} className="hover:underline">
                          {tx.resource}
                        </Link>
                      </td>
                      <td className="py-gutter-md px-gutter-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {tx.counterpartyLabel}
                      </td>
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {tx.txDate}
                      </td>
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {tx.dueOrReturned}
                      </td>
                      <td className="py-gutter-md px-gutter-md">
                        <StatusChip tone={getStatusTone(tx.status)} mono>
                          {tx.status}
                        </StatusChip>
                      </td>
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {tx.condition}
                      </td>
                      <td className="py-gutter-md px-gutter-md font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {tx.punctuality}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  )
}
