import { useEffect, useMemo, useState } from 'react'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { EmptyState } from '../../components/common/EmptyState'
import { Modal } from '../../components/common/Modal'
import { SearchInput } from '../../components/common/SearchInput'
import { SkeletonCard } from '../../components/common/SkeletonCard'
import { StatusChip } from '../../components/common/StatusChip'
import {
  buildAuditCsv,
  getAuditEntries,
} from '../../routes/services/managerService'

const AUDIT_STATES = [
  { id: 'populated', label: 'Populated' },
  { id: 'loading', label: 'Loading' },
  { id: 'empty', label: 'Empty' },
  { id: 'error', label: 'Error' },
]

const PAGE_SIZE = 5

function getStatusTone(status) {
  if (status === 'Success') return 'success'
  if (status === 'Warning') return 'warning'
  return 'error'
}

export default function ManagerAuditLog() {
  const [entries] = useState(() => getAuditEntries())
  const [auditState, setAuditState] = useState('populated')
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [dateFilter, setDateFilter] = useState('30d')
  const [sortOrder, setSortOrder] = useState('desc')
  const [currentPage, setCurrentPage] = useState(1)
  const [selectedEntry, setSelectedEntry] = useState(null)
  const [exportBanner, setExportBanner] = useState('')

  useEffect(() => {
    document.title = 'AccessHub — Manager Audit Log'
  }, [])

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const allowedAges =
      dateFilter === '24h'
        ? ['24h']
        : dateFilter === '7d'
          ? ['24h', '7d']
          : ['24h', '7d', '30d']

    return entries
      .filter((item) => {
        if (!allowedAges.includes(item.ageGroup)) return false
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false
        if (roleFilter !== 'all' && item.role !== roleFilter) return false
        if (statusFilter !== 'all' && item.status !== statusFilter) return false
        if (!q) return true
        return (
          item.id.toLowerCase().includes(q) ||
          item.user.toLowerCase().includes(q) ||
          item.action.toLowerCase().includes(q) ||
          item.entity.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        )
      })
      .sort((a, b) =>
        sortOrder === 'desc'
          ? b.tsSort.localeCompare(a.tsSort)
          : a.tsSort.localeCompare(b.tsSort),
      )
  }, [
    entries,
    searchQuery,
    categoryFilter,
    roleFilter,
    statusFilter,
    dateFilter,
    sortOrder,
  ])

  const totalPages = Math.max(1, Math.ceil(filteredEntries.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const pagedEntries = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE
    return filteredEntries.slice(start, start + PAGE_SIZE)
  }, [filteredEntries, safePage])

  const resetFilters = () => {
    setSearchQuery('')
    setCategoryFilter('all')
    setRoleFilter('all')
    setStatusFilter('all')
    setDateFilter('30d')
    setCurrentPage(1)
    setAuditState('populated')
  }

  const handleExportCsv = () => {
    const csvContent = buildAuditCsv(filteredEntries)
    if (typeof window !== 'undefined' && typeof Blob !== 'undefined') {
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'accesshub_preview_audit_log.csv'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
    }
    setExportBanner(
      `Exported local preview CSV (accesshub_preview_audit_log.csv · ${filteredEntries.length} visible entries).`,
    )
  }

  const summaryStats = useMemo(() => {
    const userActions = entries.filter(
      (e) => e.category === 'User Management' || e.role === 'Manager',
    ).length
    const resourceActivities = entries.filter(
      (e) =>
        e.category === 'Resource Management' ||
        e.category === 'Borrowing Transactions',
    ).length
    const securityEvents = entries.filter(
      (e) => e.status === 'Failed' || e.category === 'Authentication',
    ).length

    return [
      {
        label: 'Total Preview Entries',
        value: String(entries.length),
        note: 'Includes session actions',
        valueClass: 'text-light-on-surface dark:text-dark-on-surface',
      },
      {
        label: 'Manager & Role Actions',
        value: String(userActions),
        note: 'Verifications & moderation',
        valueClass: 'text-light-primary dark:text-dark-primary',
      },
      {
        label: 'Resource & Loan Events',
        value: String(resourceActivities),
        note: 'Uploads, loans & removals',
        valueClass: 'text-light-secondary dark:text-dark-secondary',
      },
      {
        label: 'Security & Auth Alerts',
        value: String(securityEvents),
        note: 'OTP & policy flags',
        valueClass: 'text-light-error dark:text-dark-error',
      },
    ]
  }, [entries])

  const effectiveEmpty =
    auditState === 'empty' ||
    (auditState === 'populated' && filteredEntries.length === 0)

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header, State Switcher & Export */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
              Audit Log
            </h1>
            <StatusChip tone="warning" icon="visibility">
              Frontend Preview · Local Log
            </StatusChip>
          </div>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Chronological preview record of authentication, moderation, transactions, and platform governance events.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            <span className="px-gutter-xs font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              State:
            </span>
            {AUDIT_STATES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAuditState(opt.id)}
                className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm ${
                  auditState === opt.id
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Button
            variant="primary"
            size="sm"
            icon="download"
            disabled={filteredEntries.length === 0}
            onClick={handleExportCsv}
          >
            Export Preview CSV
          </Button>
        </div>
      </div>

      {exportBanner ? (
        <AlertBanner
          tone="success"
          message={exportBanner}
          onDismiss={() => setExportBanner('')}
        />
      ) : null}

      {/* 4 Summary Cards */}
      <section
        aria-label="Audit summary metrics"
        className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md"
      >
        {summaryStats.map((stat) => (
          <div
            key={stat.label}
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-xs"
          >
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {stat.label}
            </span>
            <span className={`font-headline text-headline-md tabular-nums ${stat.valueClass}`}>
              {stat.value}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {stat.note}
            </span>
          </div>
        ))}
      </section>

      {/* Search, Filters & Timestamp Sort */}
      <section
        aria-label="Filter audit records"
        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm">
          <div className="md:col-span-5">
            <SearchInput
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val)
                setCurrentPage(1)
              }}
              onClear={() => {
                setSearchQuery('')
                setCurrentPage(1)
              }}
              placeholder="Search by user, action, or entity..."
              ariaLabel="Search audit log"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value)
              setCurrentPage(1)
            }}
            aria-label="Activity category"
            className="md:col-span-3 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
          >
            <option value="all">All Categories</option>
            <option value="Authentication">Authentication</option>
            <option value="User Management">User Management</option>
            <option value="Resource Management">Resource Management</option>
            <option value="Borrowing Transactions">Borrowing Transactions</option>
            <option value="Ratings">Ratings</option>
            <option value="Platform Settings">Platform Settings</option>
          </select>

          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value)
              setCurrentPage(1)
            }}
            aria-label="User role"
            className="md:col-span-2 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
          >
            <option value="all">All Roles</option>
            <option value="Manager">Manager</option>
            <option value="Student">Student</option>
            <option value="System">System</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setCurrentPage(1)
            }}
            aria-label="Status"
            className="md:col-span-2 px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
          >
            <option value="all">All Statuses</option>
            <option value="Success">Success</option>
            <option value="Warning">Warning</option>
            <option value="Failed">Failed</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value)
                setCurrentPage(1)
              }}
              aria-label="Date range"
              className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="30d">Date: Last 30 days</option>
              <option value="7d">Date: Last 7 days</option>
              <option value="24h">Date: Last 24 hours</option>
            </select>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              aria-label="Sort by timestamp"
              className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
            >
              <option value="desc">Sort: Timestamp (Newest)</option>
              <option value="asc">Sort: Timestamp (Oldest)</option>
            </select>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
          >
            Clear filters
          </button>
        </div>
      </section>

      {/* Loading State */}
      {auditState === 'loading' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {/* Error State */}
      {auditState === 'error' ? (
        <AlertBanner
          tone="error"
          icon="cloud_off"
          title="Unable to load audit log"
          message="Simulated audit archive timeout. Retry preview to restore local records."
          action={
            <Button
              variant="danger"
              size="sm"
              onClick={() => setAuditState('populated')}
            >
              Retry Preview
            </Button>
          }
        />
      ) : null}

      {/* Empty State */}
      {effectiveEmpty ? (
        <EmptyState
          icon="history_toggle_off"
          title="No matching audit entries"
          description="No audit records match the selected date range, category, role, or search query."
          action={
            <Button variant="primary" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          }
        />
      ) : null}

      {/* Populated Audit Table (Desktop) & Cards (Mobile) */}
      {auditState === 'populated' && pagedEntries.length > 0 ? (
        <>
          <section
            aria-label="Audit log records"
            className="hidden md:block bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-hidden"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Timestamp
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      User &amp; Role
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Action &amp; Category
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Affected Entity
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Description
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Status
                    </th>
                    <th className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {pagedEntries.map((item) => (
                    <tr
                      key={item.id}
                      className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low transition-colors duration-state-change ease-state-change"
                    >
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                        {item.timestamp}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <div className="flex flex-col">
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                            {item.user}
                          </span>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {item.role}
                          </span>
                        </div>
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <div className="flex flex-col">
                          <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                            {item.action}
                          </span>
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {item.category}
                          </span>
                        </div>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                        {item.entity}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-xs">
                        {item.description}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <StatusChip tone={getStatusTone(item.status)}>
                          {item.status}
                        </StatusChip>
                      </td>
                      <td className="px-gutter-md py-gutter-sm text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setSelectedEntry(item)}
                        >
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section
            aria-label="Audit log list"
            className="md:hidden flex flex-col gap-gutter-sm"
          >
            {pagedEntries.map((item) => (
              <article
                key={item.id}
                className="p-gutter-md rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs"
              >
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex flex-col">
                    <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                      {item.action}
                    </span>
                    <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {item.id} · {item.timestamp}
                    </span>
                  </div>
                  <StatusChip tone={getStatusTone(item.status)}>
                    {item.status}
                  </StatusChip>
                </div>
                <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                  {item.user} ({item.role}) ·{' '}
                  <span className="font-mono text-mono-sm">{item.entity}</span>
                </span>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {item.description}
                </p>
                <div className="flex justify-end pt-gutter-xs">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setSelectedEntry(item)}
                  >
                    Inspect Details
                  </Button>
                </div>
              </article>
            ))}
          </section>

          {/* Pagination Bar */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs">
            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filteredEntries.length)} of{' '}
              {filteredEntries.length} preview entries
            </span>
            <div className="inline-flex items-center gap-gutter-xs">
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1
                const isActive = pageNum === safePage
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setCurrentPage(pageNum)}
                    className={`px-gutter-sm py-gutter-xs rounded font-mono text-mono-sm tabular-nums ${
                      isActive
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              })}
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      ) : null}

      {/* Detailed Activity Modal */}
      <Modal
        open={Boolean(selectedEntry)}
        onClose={() => setSelectedEntry(null)}
        title={selectedEntry?.action || 'Activity Details'}
        subtitle={selectedEntry?.id}
        footer={
          <Button variant="primary" onClick={() => setSelectedEntry(null)}>
            Close
          </Button>
        }
      >
        {selectedEntry ? (
          <div className="grid grid-cols-2 gap-gutter-sm font-body text-body-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Timestamp
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {selectedEntry.timestamp}
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Status
              </span>
              <div>
                <StatusChip tone={getStatusTone(selectedEntry.status)}>
                  {selectedEntry.status}
                </StatusChip>
              </div>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Actor &amp; Role
              </span>
              <span className="text-light-on-surface dark:text-dark-on-surface">
                {selectedEntry.user} ({selectedEntry.role})
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Category
              </span>
              <span className="text-light-on-surface dark:text-dark-on-surface">
                {selectedEntry.category}
              </span>
            </div>
            <div className="col-span-2 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Affected Entity
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                {selectedEntry.entity}
              </span>
            </div>
            <div className="col-span-2 p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Description &amp; Payload
              </span>
              <p className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                {selectedEntry.description}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}
