import { useEffect, useMemo, useState } from 'react'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { EmptyState } from '../../components/common/EmptyState'
import { Modal } from '../../components/common/Modal'
import { SearchInput } from '../../components/common/SearchInput'
import { SkeletonCard } from '../../components/common/SkeletonCard'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import {
  getManagedDisputes,
  getManagedUsers,
  getReportedResources,
  moderateReportedResource,
  resolveManagedDispute,
  updateManagedUserStatus,
} from '../../routes/services/managerService'

const QUEUE_TABS = [
  { id: 'all', label: 'All Queues' },
  { id: 'users', label: 'Users' },
  { id: 'resources', label: 'Resource Moderation' },
  { id: 'disputes', label: 'Reports & Disputes' },
]

function getUserStatusTone(status) {
  if (status === 'Active') return 'success'
  if (status === 'Restricted') return 'warning'
  return 'error'
}

function getResourceStatusTone(status) {
  if (status === 'Pending') return 'warning'
  if (status === 'Dismissed') return 'neutral'
  return 'error'
}

function getDisputeStatusTone(status) {
  if (status === 'Resolved') return 'success'
  if (status === 'Escalated') return 'warning'
  return 'error'
}

function ManagerModerationInner({ defaultTab = 'all' }) {
  const [activeTab, setActiveTab] = useState(defaultTab)
  const [viewState, setViewState] = useState('populated')

  const [users, setUsers] = useState(() => getManagedUsers())
  const [reportedResources, setReportedResources] = useState(() =>
    getReportedResources(),
  )
  const [disputes, setDisputes] = useState(() => getManagedDisputes())

  // User filters
  const [userSearch, setUserSearch] = useState('')
  const [userStatusFilter, setUserStatusFilter] = useState('all')
  const [userSort, setUserSort] = useState('name-asc')

  // Resource filters
  const [resourceStatusFilter, setResourceStatusFilter] = useState('all')
  const [resourceCategoryFilter, setResourceCategoryFilter] = useState('all')

  // Dispute filters & notes draft
  const [disputeCategoryFilter, setDisputeCategoryFilter] = useState('all')
  const [disputeStatusFilter, setDisputeStatusFilter] = useState('all')
  const [disputeNotesById, setDisputeNotesById] = useState({})
  const [disputeErrorsById, setDisputeErrorsById] = useState({})

  // Detail modals & confirmation dialog
  const [selectedUserDetail, setSelectedUserDetail] = useState(null)
  const [selectedResourcePreview, setSelectedResourcePreview] = useState(null)
  const [confirmAction, setConfirmAction] = useState(null)
  const [toast, setToast] = useState({
    open: false,
    message: '',
    tone: 'inverse',
    icon: 'check_circle',
  })

  useEffect(() => {
    document.title = 'AccessHub — Manager Moderation & Disputes'
  }, [])

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase()
    return users
      .filter((u) => {
        if (userStatusFilter !== 'all' && u.status !== userStatusFilter) return false
        if (!q) return true
        return (
          u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          u.department.toLowerCase().includes(q)
        )
      })
      .sort((a, b) => {
        if (userSort === 'name-desc') return b.name.localeCompare(a.name)
        if (userSort === 'status') return a.status.localeCompare(b.status)
        return a.name.localeCompare(b.name)
      })
  }, [users, userSearch, userStatusFilter, userSort])

  const filteredResources = useMemo(() => {
    return reportedResources.filter((item) => {
      if (resourceStatusFilter !== 'all' && item.status !== resourceStatusFilter) {
        return false
      }
      if (
        resourceCategoryFilter !== 'all' &&
        item.category !== resourceCategoryFilter
      ) {
        return false
      }
      return true
    })
  }, [reportedResources, resourceStatusFilter, resourceCategoryFilter])

  const filteredDisputes = useMemo(() => {
    return disputes.filter((item) => {
      if (
        disputeCategoryFilter !== 'all' &&
        item.category !== disputeCategoryFilter
      ) {
        return false
      }
      if (disputeStatusFilter !== 'all' && item.status !== disputeStatusFilter) {
        return false
      }
      return true
    })
  }, [disputes, disputeCategoryFilter, disputeStatusFilter])

  const showToast = (message, tone = 'inverse', icon = 'check_circle') => {
    setToast({ open: true, message, tone, icon })
  }

  const requestUserAction = (user) => {
    const nextStatus =
      user.status === 'Active'
        ? 'Restricted'
        : user.status === 'Restricted'
          ? 'Suspended'
          : 'Active'
    const actionLabel =
      nextStatus === 'Restricted'
        ? 'Restrict Student Account'
        : nextStatus === 'Suspended'
          ? 'Suspend Student Account'
          : 'Restore Student Account'

    setConfirmAction({
      kind: 'user',
      userId: user.id,
      nextStatus,
      confirmVariant: nextStatus === 'Suspended' ? 'danger' : 'primary',
      title: `${actionLabel} (Local Preview)`,
      description: `Update local preview standing for ${user.name} (${user.email}) to "${nextStatus}" and record a preview entry in Audit Log? Live accounts are unaffected.`,
      confirmLabel: 'Confirm & Log Preview',
    })
  }

  const requestResourceAction = (resource, decision) => {
    setConfirmAction({
      kind: 'resource',
      resourceId: resource.id,
      decision,
      confirmVariant: decision === 'remove' ? 'danger' : 'primary',
      title:
        decision === 'remove'
          ? 'Remove Reported Resource (Local Preview)'
          : 'Dismiss Report (Local Preview)',
      description:
        decision === 'remove'
          ? `Mark "${resource.title}" (${resource.id}) as Removed in local preview state and log to the preview audit trail?`
          : `Dismiss the report for "${resource.title}" (${resource.id}) in local preview state?`,
      confirmLabel: decision === 'remove' ? 'Remove Preview' : 'Dismiss & Log',
    })
  }

  const requestDisputeAction = (dispute, decision) => {
    const draftNotes =
      disputeNotesById[dispute.id] !== undefined
        ? disputeNotesById[dispute.id]
        : dispute.resolutionNotes

    if (!String(draftNotes || '').trim()) {
      setDisputeErrorsById((prev) => ({
        ...prev,
        [dispute.id]: 'Please enter resolution findings before recording a decision.',
      }))
      return
    }

    setDisputeErrorsById((prev) => ({ ...prev, [dispute.id]: '' }))
    setConfirmAction({
      kind: 'dispute',
      disputeId: dispute.id,
      decision,
      notes: draftNotes,
      confirmVariant: 'primary',
      title:
        decision === 'escalate'
          ? `Escalate ${dispute.id} (Local Preview)`
          : `Resolve ${dispute.id} (Local Preview)`,
      description:
        decision === 'escalate'
          ? `Escalate dispute ${dispute.id} (${dispute.resourceTitle}) in local preview state and log notes to Audit Log?`
          : `Mark dispute ${dispute.id} (${dispute.resourceTitle}) as Resolved in local preview state and record notes?`,
      confirmLabel: 'Confirm & Log Preview',
    })
  }

  const handleConfirmAction = () => {
    if (!confirmAction) return
    if (confirmAction.kind === 'user') {
      setUsers(updateManagedUserStatus(confirmAction.userId, confirmAction.nextStatus))
      showToast(`Preview standing updated to ${confirmAction.nextStatus} and logged.`)
    } else if (confirmAction.kind === 'resource') {
      setReportedResources(
        moderateReportedResource(confirmAction.resourceId, confirmAction.decision),
      )
      showToast(
        confirmAction.decision === 'remove'
          ? 'Resource marked Removed in local preview.'
          : 'Report dismissed in local preview.',
      )
    } else if (confirmAction.kind === 'dispute') {
      setDisputes(
        resolveManagedDispute(
          confirmAction.disputeId,
          confirmAction.decision,
          confirmAction.notes,
        ),
      )
      showToast(
        confirmAction.decision === 'escalate'
          ? `Dispute ${confirmAction.disputeId} escalated in preview.`
          : `Dispute ${confirmAction.disputeId} resolved in preview.`,
      )
    }
    setConfirmAction(null)
  }

  const showUsers = activeTab === 'all' || activeTab === 'users'
  const showResources = activeTab === 'all' || activeTab === 'resources'
  const showDisputes = activeTab === 'all' || activeTab === 'disputes'

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Top Preview Notice & Queue Tabs */}
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm">
          <div className="flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
            {QUEUE_TABS.map((tab) => {
              const selected = activeTab === tab.id
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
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

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <StatusChip tone="warning" icon="visibility">
              Local Preview Actions Only
            </StatusChip>
            <div className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
              {['populated', 'loading', 'error'].map((stateId) => (
                <button
                  key={stateId}
                  type="button"
                  onClick={() => setViewState(stateId)}
                  className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm capitalize ${
                    viewState === stateId
                      ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {stateId}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {viewState === 'loading' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : null}

      {viewState === 'error' ? (
        <AlertBanner
          tone="error"
          icon="cloud_off"
          title="Unable to load moderation queues"
          message="Simulated moderation service error. Check preview connection and retry."
          action={
            <Button variant="danger" size="sm" onClick={() => setViewState('populated')}>
              Retry Preview
            </Button>
          }
        />
      ) : null}

      {viewState === 'populated' ? (
        <>
          {/* SECTION 1: USER MANAGEMENT */}
          {showUsers ? (
            <section
              aria-labelledby="users-heading"
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <h1
                    id="users-heading"
                    className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    User Management
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Searchable institutional student directory and local account standing preview controls.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <SearchInput
                    value={userSearch}
                    onChange={setUserSearch}
                    onClear={() => setUserSearch('')}
                    placeholder="Search name, email, or department..."
                    ariaLabel="Search student directory"
                    className="w-full sm:w-64"
                  />
                  <select
                    value={userStatusFilter}
                    onChange={(e) => setUserStatusFilter(e.target.value)}
                    aria-label="Filter user status"
                    className="px-gutter-sm py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="all">Status: All</option>
                    <option value="Active">Active</option>
                    <option value="Restricted">Restricted</option>
                    <option value="Suspended">Suspended</option>
                  </select>
                  <select
                    value={userSort}
                    onChange={(e) => setUserSort(e.target.value)}
                    aria-label="Sort users"
                    className="px-gutter-sm py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="name-asc">Sort: Name (A–Z)</option>
                    <option value="name-desc">Sort: Name (Z–A)</option>
                    <option value="status">Sort: Standing</option>
                  </select>
                </div>
              </div>

              {filteredUsers.length === 0 ? (
                <EmptyState
                  icon="group_off"
                  title="No matching students"
                  description="No accounts match the active directory search or standing filter."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setUserSearch('')
                        setUserStatusFilter('all')
                      }}
                    >
                      Clear User Filters
                    </Button>
                  }
                />
              ) : (
                <>
                  {/* Mobile User Directory Cards (< md) */}
                  <div className="md:hidden flex flex-col gap-gutter-sm">
                    {filteredUsers.map((user) => {
                      const actionLabel =
                        user.status === 'Active'
                          ? 'Restrict'
                          : user.status === 'Restricted'
                            ? 'Suspend'
                            : 'Restore'
                      return (
                        <article
                          key={user.id}
                          className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm"
                        >
                          <div className="flex items-start justify-between gap-gutter-sm">
                            <div className="flex flex-col min-w-0">
                              <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                                {user.name}
                              </span>
                              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                                {user.email}
                              </span>
                            </div>
                            <StatusChip tone={getUserStatusTone(user.status)} mono>
                              {user.status}
                            </StatusChip>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {user.department} · {user.yearLabel} ·{' '}
                              <span className="font-mono text-success dark:text-success-container">
                                {user.verification}
                              </span>
                            </span>
                            <div className="flex items-center gap-gutter-xs">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedUserDetail(user)}
                              >
                                Details
                              </Button>
                              <Button
                                variant={user.status === 'Restricted' ? 'danger' : 'secondary'}
                                size="sm"
                                onClick={() => requestUserAction(user)}
                              >
                                {actionLabel}
                              </Button>
                            </div>
                          </div>
                        </article>
                      )
                    })}
                  </div>

                  {/* Desktop User Directory Table (md+) */}
                  <div className="hidden md:block bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low">
                          <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Student
                          </th>
                          <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Dept. &amp; Year
                          </th>
                          <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Verification
                          </th>
                          <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Status
                          </th>
                          <th className="py-gutter-sm px-gutter-md font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                        {filteredUsers.map((user) => {
                          const actionLabel =
                            user.status === 'Active'
                              ? 'Restrict'
                              : user.status === 'Restricted'
                                ? 'Suspend'
                                : 'Restore'
                          return (
                            <tr key={user.id}>
                              <td className="py-gutter-md px-gutter-md">
                                <div className="flex flex-col">
                                  <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                                    {user.name}
                                  </span>
                                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                    {user.email}
                                  </span>
                                </div>
                              </td>
                              <td className="py-gutter-md px-gutter-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                                {user.department} · {user.yearLabel}
                              </td>
                              <td className="py-gutter-md px-gutter-md font-mono text-mono-sm text-success dark:text-success-container">
                                {user.verification}
                              </td>
                              <td className="py-gutter-md px-gutter-md">
                                <StatusChip tone={getUserStatusTone(user.status)} mono>
                                  {user.status}
                                </StatusChip>
                              </td>
                              <td className="py-gutter-md px-gutter-md text-right">
                                <div className="inline-flex items-center gap-gutter-xs">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setSelectedUserDetail(user)}
                                  >
                                    Details
                                  </Button>
                                  <Button
                                    variant={
                                      user.status === 'Restricted' ? 'danger' : 'secondary'
                                    }
                                    size="sm"
                                    onClick={() => requestUserAction(user)}
                                  >
                                    {actionLabel}
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          ) : null}

          {/* SECTION 2: RESOURCE MODERATION */}
          {showResources ? (
            <section
              aria-labelledby="resources-heading"
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
                <div>
                  <h2
                    id="resources-heading"
                    className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Resource Moderation Queue
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Review flagged listings and preview decisions locally.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <select
                    value={resourceCategoryFilter}
                    onChange={(e) => setResourceCategoryFilter(e.target.value)}
                    aria-label="Filter report category"
                    className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="all">Reason: All</option>
                    <option value="Copyright">Copyright</option>
                    <option value="Misleading">Misleading</option>
                    <option value="Quality">Low Legibility</option>
                  </select>
                  <select
                    value={resourceStatusFilter}
                    onChange={(e) => setResourceStatusFilter(e.target.value)}
                    aria-label="Filter moderation status"
                    className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="all">Queue: All</option>
                    <option value="Pending">Pending</option>
                    <option value="Dismissed">Dismissed</option>
                    <option value="Removed">Removed</option>
                  </select>
                </div>
              </div>

              {filteredResources.length === 0 ? (
                <EmptyState
                  icon="inventory_2"
                  title="No reported resources in this view"
                  description="No listings match the selected moderation filters."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setResourceCategoryFilter('all')
                        setResourceStatusFilter('all')
                      }}
                    >
                      Reset Filters
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  {filteredResources.map((item) => {
                    const isModerated = item.status !== 'Pending'
                    return (
                      <article
                        key={item.id}
                        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md"
                      >
                        <div className="flex flex-col gap-gutter-sm">
                          <div className="flex items-center justify-between gap-gutter-sm">
                            <StatusChip tone={getResourceStatusTone(item.status)} mono>
                              {item.status === 'Pending'
                                ? item.badgeLabel
                                : `${item.status} (Preview)`}
                            </StatusChip>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {item.id}
                            </span>
                          </div>
                          <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                            {item.title}
                          </h3>
                          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Uploader: <strong>{item.uploaderEmail}</strong> · Reason:{' '}
                            {item.reason}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelectedResourcePreview(item)}
                          >
                            Preview
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isModerated}
                            onClick={() => requestResourceAction(item, 'dismiss')}
                          >
                            Dismiss Report
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            disabled={isModerated}
                            onClick={() => requestResourceAction(item, 'remove')}
                          >
                            Remove Resource
                          </Button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          ) : null}

          {/* SECTION 3: REPORTS & DISPUTES */}
          {showDisputes ? (
            <section
              aria-labelledby="disputes-heading"
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
                <div>
                  <h2
                    id="disputes-heading"
                    className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Reports &amp; Disputes Queue
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Compare participant evidence scoped strictly to active disputes.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <select
                    value={disputeCategoryFilter}
                    onChange={(e) => setDisputeCategoryFilter(e.target.value)}
                    aria-label="Filter dispute category"
                    className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="all">Category: All</option>
                    <option value="Damaged Resource">Damaged</option>
                    <option value="Lost">Lost</option>
                    <option value="Late Return">Late Return</option>
                    <option value="Other">Other</option>
                  </select>
                  <select
                    value={disputeStatusFilter}
                    onChange={(e) => setDisputeStatusFilter(e.target.value)}
                    aria-label="Filter dispute status"
                    className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface"
                  >
                    <option value="all">Status: All</option>
                    <option value="Open">Open</option>
                    <option value="Escalated">Escalated</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
              </div>

              {filteredDisputes.length === 0 ? (
                <EmptyState
                  icon="gavel"
                  title="No disputes match filters"
                  description="Adjust category or status filters to view active peer disputes."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setDisputeCategoryFilter('all')
                        setDisputeStatusFilter('all')
                      }}
                    >
                      Reset Dispute Filters
                    </Button>
                  }
                />
              ) : (
                <div className="flex flex-col gap-gutter-md">
                  {filteredDisputes.map((dispute) => {
                    const noteValue =
                      disputeNotesById[dispute.id] !== undefined
                        ? disputeNotesById[dispute.id]
                        : dispute.resolutionNotes
                    const noteError = disputeErrorsById[dispute.id]
                    const isResolved = dispute.status === 'Resolved'

                    return (
                      <article
                        key={dispute.id}
                        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                          <div className="flex flex-wrap items-center gap-gutter-sm">
                            <StatusChip tone={getDisputeStatusTone(dispute.status)} mono>
                              {dispute.status} · {dispute.category}
                            </StatusChip>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {dispute.id} · {dispute.resourceTitle}
                            </span>
                          </div>
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Categories: Damaged | Lost | Late Return | Other
                          </span>
                        </div>

                        {/* Evidence Comparison */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                          <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                              Lender Evidence ({dispute.lenderName})
                            </span>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {dispute.lenderEvidence}
                            </p>
                          </div>
                          <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                              Borrower Evidence ({dispute.borrowerName})
                            </span>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {dispute.borrowerEvidence}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label
                            htmlFor={`notes-${dispute.id}`}
                            className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                          >
                            Resolution notes (recorded in preview audit log)
                          </label>
                          <textarea
                            id={`notes-${dispute.id}`}
                            rows={2}
                            value={noteValue}
                            readOnly={isResolved}
                            onChange={(e) => {
                              setDisputeNotesById((prev) => ({
                                ...prev,
                                [dispute.id]: e.target.value,
                              }))
                              if (noteError) {
                                setDisputeErrorsById((prev) => ({
                                  ...prev,
                                  [dispute.id]: '',
                                }))
                              }
                            }}
                            placeholder="Document findings and decision rationale..."
                            className={`w-full px-gutter-md py-gutter-sm rounded border bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary ${
                              noteError
                                ? 'border-light-error dark:border-dark-error'
                                : 'border-light-outline-variant dark:border-dark-outline-variant'
                            }`}
                          />
                          {noteError ? (
                            <span className="font-body text-body-sm text-light-error dark:text-dark-error">
                              {noteError}
                            </span>
                          ) : null}
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-gutter-sm">
                          <Button
                            variant="secondary"
                            size="md"
                            disabled={isResolved || dispute.status === 'Escalated'}
                            onClick={() => requestDisputeAction(dispute, 'escalate')}
                          >
                            Escalate
                          </Button>
                          <Button
                            variant="primary"
                            size="md"
                            disabled={isResolved}
                            onClick={() => requestDisputeAction(dispute, 'resolve')}
                          >
                            {isResolved ? 'Resolved (Preview)' : 'Resolve Dispute'}
                          </Button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          ) : null}
        </>
      ) : null}

      {/* User Detail Modal */}
      <Modal
        open={Boolean(selectedUserDetail)}
        onClose={() => setSelectedUserDetail(null)}
        title={selectedUserDetail?.name || 'Student Details'}
        subtitle={selectedUserDetail?.email}
        footer={
          <Button variant="primary" onClick={() => setSelectedUserDetail(null)}>
            Close
          </Button>
        }
      >
        {selectedUserDetail ? (
          <div className="grid grid-cols-2 gap-gutter-md font-body text-body-sm">
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Department
              </span>
              <p className="text-light-on-surface dark:text-dark-on-surface">
                {selectedUserDetail.department} · {selectedUserDetail.yearLabel}
              </p>
            </div>
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Standing
              </span>
              <div className="mt-gutter-xs">
                <StatusChip tone={getUserStatusTone(selectedUserDetail.status)} mono>
                  {selectedUserDetail.status}
                </StatusChip>
              </div>
            </div>
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Active Loans / Shared
              </span>
              <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                {selectedUserDetail.activeLoans} active · {selectedUserDetail.sharedCount} shared
              </p>
            </div>
            <div>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Reports Count
              </span>
              <p className="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">
                {selectedUserDetail.reportsCount}
              </p>
            </div>
            <div className="col-span-2 p-gutter-sm rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Latest Standing Note
              </span>
              <p className="text-light-on-surface dark:text-dark-on-surface mt-gutter-xs">
                {selectedUserDetail.lastNote}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Reported Resource Preview Modal */}
      <Modal
        open={Boolean(selectedResourcePreview)}
        onClose={() => setSelectedResourcePreview(null)}
        title={selectedResourcePreview?.title || 'Resource Preview'}
        subtitle={
          selectedResourcePreview
            ? `${selectedResourcePreview.id} · ${selectedResourcePreview.courseCode}`
            : ''
        }
        footer={
          <Button variant="primary" onClick={() => setSelectedResourcePreview(null)}>
            Close Preview
          </Button>
        }
      >
        {selectedResourcePreview ? (
          <div className="flex flex-col gap-gutter-sm font-body text-body-sm">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <StatusChip tone={getResourceStatusTone(selectedResourcePreview.status)} mono>
                {selectedResourcePreview.badgeLabel}
              </StatusChip>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {selectedResourcePreview.format}
              </span>
            </div>
            <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Uploader: <strong>{selectedResourcePreview.uploaderEmail}</strong>
            </p>
            <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                Flagged Evidence Summary
              </span>
              <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
                {selectedResourcePreview.previewExcerpt}
              </p>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        open={Boolean(confirmAction)}
        onClose={() => setConfirmAction(null)}
        onConfirm={handleConfirmAction}
        title={confirmAction?.title || 'Confirm Action'}
        description={confirmAction?.description}
        confirmLabel={confirmAction?.confirmLabel || 'Confirm & Log Preview'}
        confirmVariant={confirmAction?.confirmVariant || 'primary'}
      />

      <Toast
        open={toast.open}
        message={toast.message}
        tone={toast.tone}
        icon={toast.icon}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
      />
    </div>
  )
}

export default function ManagerModeration({ defaultTab = 'all' }) {
  return <ManagerModerationInner key={defaultTab} defaultTab={defaultTab} />
}
