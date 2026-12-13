import { useEffect, useMemo, useState } from 'react'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { EmptyState } from '../../components/common/EmptyState'
import { SkeletonCard } from '../../components/common/SkeletonCard'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import {
  appointPreviewManager,
  getManagerGovernanceState,
  getRatingAppeals,
  recordRatingModerationDecision,
  updateGovernancePolicyPreview,
  validateInstitutionalManagerEmail,
} from '../../routes/services/managerService'

const SECTION_TABS = [
  { id: 'all', label: 'All Governance' },
  { id: 'ratings', label: 'Rating Management' },
  { id: 'settings', label: 'Manager Settings' },
]

const RATING_DECISION_OPTIONS = [
  'Uphold Damaged Rating',
  'Override to Good (Pre-existing wear)',
  'Exclude from Reputation Score',
  'Uphold Fair Condition Rating',
]

function getAppealTone(status) {
  if (status.includes('Moderated')) return 'success'
  if (status === 'Under Review') return 'warning'
  return 'error'
}

function ManagerRatingsSettingsInner({ defaultTab = 'all' }) {
  const [activeTab, setActiveTab] = useState(defaultTab)
  const [viewState, setViewState] = useState('populated')

  const [appeals, setAppeals] = useState(() => getRatingAppeals())
  const [appealStatusFilter, setAppealStatusFilter] = useState('all')
  const [decisionById, setDecisionById] = useState({})

  const [governance, setGovernance] = useState(() => getManagerGovernanceState())
  const [policyDraft, setPolicyDraft] = useState(
    () => getManagerGovernanceState().policy,
  )
  const [appointEmail, setAppointEmail] = useState('')
  const [appointError, setAppointError] = useState('')
  const [confirmState, setConfirmState] = useState(null)
  const [toast, setToast] = useState({
    open: false,
    message: '',
    tone: 'inverse',
    icon: 'check_circle',
  })

  useEffect(() => {
    document.title = 'AccessHub — Manager Ratings & Governance'
  }, [])

  const filteredAppeals = useMemo(() => {
    if (appealStatusFilter === 'all') return appeals
    return appeals.filter((item) => item.status === appealStatusFilter)
  }, [appeals, appealStatusFilter])

  const showToast = (message, tone = 'inverse', icon = 'check_circle') => {
    setToast({ open: true, message, tone, icon })
  }

  const handleRequestRatingDecision = (appeal) => {
    const decision = decisionById[appeal.id] || appeal.selectedDecision
    setConfirmState({
      kind: 'rating',
      appealId: appeal.id,
      decision,
      title: `Record Moderation Decision (Local Preview)`,
      description: `Apply "${decision}" to ${appeal.id} in local preview state? Original rating history stays preserved in the preview audit log.`,
      confirmLabel: 'Record Preview Decision',
    })
  }

  const handleRequestPolicySave = () => {
    setConfirmState({
      kind: 'policy',
      title: 'Update Platform Policy (Local Preview)',
      description: `Set preview PDF upload limit to ${policyDraft.maxPdfSizeMb} MB and update local session governance settings?`,
      confirmLabel: 'Save Preview Policy',
    })
  }

  const handleSubmitAppoint = (event) => {
    event.preventDefault()
    const validation = validateInstitutionalManagerEmail(appointEmail)
    if (!validation.valid) {
      setAppointError(validation.error)
      return
    }
    setAppointError('')
    setConfirmState({
      kind: 'appoint',
      email: appointEmail.trim().toLowerCase(),
      title: 'Confirm Manager Appointment (Local Preview)',
      description: `Simulate granting authorized manager privileges to ${appointEmail.trim().toLowerCase()} in local preview state? No real role or invitation email is issued without backend auth.`,
      confirmLabel: 'Confirm Preview Invite',
    })
  }

  const handleConfirm = () => {
    if (!confirmState) return

    if (confirmState.kind === 'rating') {
      setAppeals(
        recordRatingModerationDecision(confirmState.appealId, confirmState.decision),
      )
      showToast(`Recorded preview moderation decision for ${confirmState.appealId}.`)
    } else if (confirmState.kind === 'policy') {
      const updated = updateGovernancePolicyPreview(policyDraft)
      setGovernance(updated)
      setPolicyDraft(updated.policy)
      showToast('Platform preview policy updated and logged.')
    } else if (confirmState.kind === 'appoint') {
      const updated = appointPreviewManager(confirmState.email)
      setGovernance(updated)
      setAppointEmail('')
      showToast(`Added ${confirmState.email} as local preview invite.`, 'success', 'admin_panel_settings')
    }

    setConfirmState(null)
  }

  const showRatings = activeTab === 'all' || activeTab === 'ratings'
  const showSettings = activeTab === 'all' || activeTab === 'settings'

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Section Tabs & State Preview */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm">
        <div className="flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant">
          {SECTION_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                activeTab === tab.id
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <StatusChip tone="warning" icon="visibility">
            Frontend Preview Only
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
          title="Unable to load rating & governance settings"
          message="Simulated governance fetch error. Retry preview to restore local settings."
          action={
            <Button variant="danger" size="sm" onClick={() => setViewState('populated')}>
              Retry Preview
            </Button>
          }
        />
      ) : null}

      {viewState === 'populated' ? (
        <>
          {/* SECTION 1: RATING MANAGEMENT */}
          {showRatings ? (
            <section
              aria-labelledby="ratings-heading"
              className="flex flex-col gap-gutter-md"
            >
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <h1
                    id="ratings-heading"
                    className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Rating Management
                  </h1>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Review disputed condition and punctuality ratings separately while preserving the full audit trail.
                  </p>
                </div>

                <select
                  value={appealStatusFilter}
                  onChange={(e) => setAppealStatusFilter(e.target.value)}
                  aria-label="Filter rating appeals"
                  className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-sm text-light-on-surface dark:text-dark-on-surface self-start sm:self-auto"
                >
                  <option value="all">Appeals: All</option>
                  <option value="Appeal Pending">Appeal Pending</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Moderated (Preview)">Moderated (Preview)</option>
                </select>
              </div>

              {filteredAppeals.length === 0 ? (
                <EmptyState
                  icon="star_half"
                  title="No rating appeals match this filter"
                  description="Clear the status filter to inspect all disputed peer ratings."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setAppealStatusFilter('all')}
                    >
                      Show All Appeals
                    </Button>
                  }
                />
              ) : (
                <div className="flex flex-col gap-gutter-md">
                  {filteredAppeals.map((appeal) => {
                    const selectedDecision =
                      decisionById[appeal.id] || appeal.selectedDecision
                    return (
                      <article
                        key={appeal.id}
                        className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-md"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                          <div className="flex flex-col">
                            <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                              {appeal.title}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {appeal.participants}
                            </span>
                          </div>
                          <StatusChip tone={getAppealTone(appeal.status)} mono>
                            {appeal.status}
                          </StatusChip>
                        </div>

                        {/* Separate Condition vs Punctuality Review */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                          <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                                Condition Feedback (Disputed)
                              </span>
                              <span className="font-mono text-mono-sm text-light-error dark:text-dark-error">
                                {appeal.conditionBadge}
                              </span>
                            </div>
                            <select
                              value={selectedDecision}
                              disabled={appeal.moderated}
                              onChange={(e) =>
                                setDecisionById((prev) => ({
                                  ...prev,
                                  [appeal.id]: e.target.value,
                                }))
                              }
                              aria-label={`Moderation decision for ${appeal.id}`}
                              className="w-full px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                            >
                              {RATING_DECISION_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="p-gutter-md rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                            <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                                Punctuality Feedback
                              </span>
                              <span className="font-mono text-mono-sm text-success dark:text-success-container">
                                {appeal.punctualityBadge}
                              </span>
                            </div>
                            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {appeal.punctualityNote}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Original rating history is preserved in audit log
                          </span>
                          <Button
                            variant={appeal.moderated ? 'secondary' : 'primary'}
                            disabled={appeal.moderated}
                            onClick={() => handleRequestRatingDecision(appeal)}
                          >
                            {appeal.moderated
                              ? 'Decision Recorded (Preview) ✓'
                              : 'Record Moderation Decision'}
                          </Button>
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}
            </section>
          ) : null}

          {/* SECTION 2: MANAGER SETTINGS & RESTRICTED APPOINTMENT */}
          {showSettings ? (
            <section
              aria-labelledby="settings-heading"
              className="flex flex-col gap-gutter-md"
            >
              <h2
                id="settings-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Manager Settings &amp; Governance
              </h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md items-stretch">
                {/* Manager Profile & Security + Policy Controls */}
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-md">
                    <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                      Manager Profile &amp; Security
                    </h3>
                    <div className="flex items-center gap-gutter-md">
                      <span className="w-11 h-11 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary inline-flex items-center justify-center font-headline text-title-md shrink-0">
                        {governance.profile.initials}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                          {governance.profile.name}
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                          {governance.profile.email} · {governance.profile.role}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                          Institutional Email OTP
                        </span>
                        <span className="font-mono text-mono-sm text-success dark:text-success-container shrink-0">
                          {governance.policy.enforceInstitutionalOtp
                            ? 'Enforced ✓'
                            : 'Optional'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                          Session Audit Logging
                        </span>
                        <span className="font-mono text-mono-sm text-success dark:text-success-container shrink-0">
                          Active ✓
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
                        <label
                          htmlFor="policy-pdf-limit"
                          className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                        >
                          Max PDF Upload Limit
                        </label>
                        <select
                          id="policy-pdf-limit"
                          value={policyDraft.maxPdfSizeMb}
                          onChange={(e) =>
                            setPolicyDraft((prev) => ({
                              ...prev,
                              maxPdfSizeMb: Number(e.target.value),
                            }))
                          }
                          className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface"
                        >
                          <option value={10}>10 MB</option>
                          <option value={20}>20 MB</option>
                          <option value={25}>25 MB</option>
                          <option value={50}>50 MB</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex justify-end">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleRequestPolicySave}
                    >
                      Save Policy Preview
                    </Button>
                  </div>
                </article>

                {/* Authorized Manager List & Appointment */}
                <article className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md sm:p-gutter-lg flex flex-col justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-md">
                    <div className="flex items-center justify-between">
                      <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                        Authorized Managers
                      </h3>
                      <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {governance.managers.length} listed
                      </span>
                    </div>

                    <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {governance.managers.map((mgr) => (
                        <li
                          key={mgr.id}
                          className="py-gutter-xs flex items-center justify-between gap-gutter-sm"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {mgr.name}
                            </span>
                            <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {mgr.email}
                            </span>
                          </div>
                          <span
                            className={`font-mono text-mono-sm shrink-0 ${
                              mgr.role === 'Lead Manager'
                                ? 'text-light-primary dark:text-dark-primary'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                            }`}
                          >
                            {mgr.role}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <form
                    onSubmit={handleSubmitAppoint}
                    noValidate
                    className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm"
                  >
                    <label
                      htmlFor="appoint-email-input"
                      className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Appoint Verified Institutional User (Restricted Preview)
                    </label>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
                      <input
                        id="appoint-email-input"
                        type="email"
                        value={appointEmail}
                        onChange={(e) => {
                          setAppointEmail(e.target.value)
                          if (appointError) setAppointError('')
                        }}
                        placeholder="verified.user@bitsathy.ac.in"
                        className="flex-1 px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
                      />
                      <Button variant="primary" type="submit">
                        Appoint
                      </Button>
                    </div>
                    {appointError ? (
                      <span className="font-body text-body-sm text-light-error dark:text-dark-error">
                        {appointError}
                      </span>
                    ) : null}
                  </form>
                </article>
              </div>
            </section>
          ) : null}
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmState)}
        onClose={() => setConfirmState(null)}
        onConfirm={handleConfirm}
        title={confirmState?.title || 'Confirm Action'}
        description={confirmState?.description}
        confirmLabel={confirmState?.confirmLabel || 'Confirm Preview'}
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

export default function ManagerRatingsSettings({ defaultTab = 'all' }) {
  return <ManagerRatingsSettingsInner key={defaultTab} defaultTab={defaultTab} />
}
