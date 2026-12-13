import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { EmptyState } from '../../components/common/EmptyState'
import { Modal } from '../../components/common/Modal'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import {
  getBorrowingTransactionById,
  getStatusTone,
  TRANSACTION_STATUSES,
  updateIncomingRequestStatus,
  updateOutgoingLoanStatus,
} from '../../routes/services/borrowingService'

const RETURN_CONDITIONS = ['Excellent', 'Good', 'Damaged', 'Lost']
const RETURN_PUNCTUALITY = [
  'On-time',
  'Late with approved extension',
  'Late without approved extension',
]

function getTimelineSteps(tx, status) {
  const acceptedDone = status !== 'Requested' && status !== 'Declined'
  const handoverDone = [
    'Active',
    'Return Pending',
    'Returned',
    'Completed',
    'Overdue',
    'Disputed',
  ].includes(status)
  const returnDone = ['Returned', 'Completed'].includes(status)

  return [
    {
      title: 'Requested & Accepted',
      detail: acceptedDone
        ? `${tx.counterparty.name} accepted the ${tx.durationLabel}.`
        : 'Awaiting lender response to proposed borrowing dates.',
      time: tx.borrowLabel || 'Dec 7',
      icon: acceptedDone ? 'check_circle' : 'radio_button_checked',
      iconClass: acceptedDone
        ? 'text-success dark:text-success-container'
        : 'text-light-primary dark:text-dark-primary',
    },
    {
      title: 'Handover Confirmed (Both Parties)',
      detail: handoverDone
        ? 'Physical resource handed over at agreed campus pickup spot.'
        : 'Waiting for both borrower and lender handover confirmation.',
      time: handoverDone ? tx.handoverLabel : 'Pending',
      icon: handoverDone
        ? 'check_circle'
        : status === 'Handover Pending' || status === 'Accepted'
          ? 'radio_button_checked'
          : 'radio_button_unchecked',
      iconClass: handoverDone
        ? 'text-success dark:text-success-container'
        : status === 'Handover Pending' || status === 'Accepted'
          ? 'text-light-primary dark:text-dark-primary'
          : 'text-light-outline dark:text-dark-outline',
    },
    {
      title: status === 'Overdue' ? 'Active Loan Period (Overdue)' : 'Active Loan Period',
      detail: `Agreed return date: ${tx.dueFullLabel}.`,
      time: `Due ${tx.dueLabel || tx.dueFullLabel}`,
      icon: returnDone
        ? 'check_circle'
        : handoverDone
          ? 'radio_button_checked'
          : 'radio_button_unchecked',
      iconClass: returnDone
        ? 'text-success dark:text-success-container'
        : status === 'Overdue' || status === 'Disputed'
          ? 'text-light-error dark:text-dark-error'
          : handoverDone
            ? 'text-light-primary dark:text-dark-primary'
            : 'text-light-outline dark:text-dark-outline',
    },
    {
      title: 'Return Pending → Returned → Completed',
      detail: returnDone
        ? 'Return and receipt confirmed by both parties.'
        : 'Requires both borrower return and lender receipt confirmation.',
      time: returnDone ? 'Completed' : status === 'Return Pending' ? 'In Review' : 'Pending',
      icon: returnDone
        ? 'check_circle'
        : status === 'Return Pending'
          ? 'radio_button_checked'
          : 'radio_button_unchecked',
      iconClass: returnDone
        ? 'text-success dark:text-success-container'
        : status === 'Return Pending'
          ? 'text-warning'
          : 'text-light-outline dark:text-dark-outline',
    },
  ]
}

export default function BorrowingDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const transaction = useMemo(() => getBorrowingTransactionById(id), [id])

  const [statusOverride, setStatusOverride] = useState({ id: null, status: null })
  const [handoverOverride, setHandoverOverride] = useState({ id: null, confirmed: false })
  const [returnFeedback, setReturnFeedback] = useState({
    id: null,
    condition: 'Excellent',
    punctuality: 'On-time',
    submitted: false,
  })

  const [handoverConfirmOpen, setHandoverConfirmOpen] = useState(false)
  const [returnModalOpen, setReturnModalOpen] = useState(false)
  const [selectedCondition, setSelectedCondition] = useState('Excellent')
  const [selectedPunctuality, setSelectedPunctuality] = useState('On-time')
  const [toastState, setToastState] = useState({ open: false, message: '' })

  useEffect(() => {
    document.title = transaction
      ? `AccessHub — ${transaction.id} · Borrowing Details`
      : 'AccessHub — Transaction Not Found'
  }, [transaction])

  useEffect(() => {
    if (!toastState.open) return undefined
    const timer = setTimeout(() => {
      setToastState({ open: false, message: '' })
    }, 3500)
    return () => clearTimeout(timer)
  }, [toastState.open])

  if (!transaction) {
    return (
      <div className="flex flex-col gap-gutter-lg">
        <Link
          to="/my-loans"
          className="inline-flex self-start items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to My Loans</span>
        </Link>

        <EmptyState
          icon="receipt_long"
          title="Transaction not found"
          description="This borrowing record could not be found in your current session."
          action={
            <Link
              to="/my-loans"
              className="px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md"
            >
              Return to My Loans
            </Link>
          }
        />
      </div>
    )
  }

  const activeStatus =
    statusOverride.id === transaction.id && statusOverride.status
      ? statusOverride.status
      : transaction.status

  const handoverDone =
    (handoverOverride.id === transaction.id && handoverOverride.confirmed) ||
    ['Active', 'Return Pending', 'Returned', 'Completed', 'Overdue', 'Disputed'].includes(
      activeStatus,
    )

  const returnSubmitted =
    (returnFeedback.id === transaction.id && returnFeedback.submitted) ||
    ['Return Pending', 'Returned', 'Completed'].includes(activeStatus)

  const feedbackSummary =
    returnFeedback.id === transaction.id && returnFeedback.submitted ? returnFeedback : null

  const timelineSteps = getTimelineSteps(transaction, activeStatus)
  const isLenderRole = transaction.role === 'Lender'

  function handleSelectStatus(nextStatus) {
    setStatusOverride({ id: transaction.id, status: nextStatus })
    if (isLenderRole) {
      updateIncomingRequestStatus(transaction.id, nextStatus)
    } else {
      updateOutgoingLoanStatus(transaction.id, nextStatus)
    }
  }

  function handleConfirmHandover() {
    setHandoverOverride({ id: transaction.id, confirmed: true })
    handleSelectStatus('Active')
    setHandoverConfirmOpen(false)
    setToastState({
      open: true,
      message: 'Handover confirmed locally. Loan status updated to Active.',
    })
  }

  function handleSubmitReturn(event) {
    event.preventDefault()
    setReturnFeedback({
      id: transaction.id,
      condition: selectedCondition,
      punctuality: selectedPunctuality,
      submitted: true,
    })
    const nextStatus = isLenderRole ? 'Completed' : 'Return Pending'
    handleSelectStatus(nextStatus)
    setReturnModalOpen(false)
    setToastState({
      open: true,
      message: isLenderRole
        ? 'Lender receipt confirmed. Transaction marked Completed.'
        : 'Return marked — awaiting lender receipt confirmation.',
    })
  }

  return (
    <>
      {/* Back Link & Transaction ID */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <Link
          to="/my-loans"
          className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to My Loans</span>
        </Link>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            Transaction {transaction.id}
          </span>
          <StatusChip tone={isLenderRole ? 'secondary' : 'primary'} mono>
            Your Role: {transaction.role}
          </StatusChip>
          <StatusChip tone={getStatusTone(activeStatus)} mono>
            {activeStatus}
          </StatusChip>
        </div>
      </div>

      {/* Status Preview Bar (All 9 Required Business Statuses) */}
      <section
        aria-label="Transaction status preview"
        className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-md flex flex-wrap items-center gap-gutter-xs"
      >
        <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-gutter-sm">
          Status state:
        </span>
        {TRANSACTION_STATUSES.map((item) => {
          const isSelected = activeStatus === item.label
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => handleSelectStatus(item.label)}
              aria-pressed={isSelected}
              className={`px-gutter-sm py-gutter-xs rounded font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                isSelected
                  ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                  : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {item.label}
            </button>
          )
        })}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-gutter-lg items-start">
        {/* Left Column: Timeline & Dual-Party Confirmations */}
        <div className="flex flex-col gap-gutter-lg">
          {/* Transaction Timeline */}
          <section
            aria-labelledby="timeline-heading"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h1
                id="timeline-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Borrowing Timeline
              </h1>
              <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {transaction.durationLabel}
              </span>
            </div>

            <ol className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              {timelineSteps.map((step) => (
                <li key={step.title} className="flex items-start justify-between gap-gutter-md">
                  <div className="flex items-start gap-gutter-sm">
                    <span
                      className={`material-symbols-outlined text-title-md shrink-0 ${step.iconClass}`}
                      aria-hidden="true"
                    >
                      {step.icon}
                    </span>
                    <div className="flex flex-col">
                      <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                        {step.title}
                      </span>
                      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {step.detail}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                    {step.time}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {/* Dual-Party Handover & Return Confirmations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
            {/* Handover Confirmation */}
            <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Handover Confirmation
                </h2>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {isLenderRole ? 'Lender (You)' : `Lender (${transaction.counterparty.name})`}
                  </span>
                  <span
                    className={`font-mono text-mono-sm ${
                      handoverDone
                        ? 'text-success dark:text-success-container'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {handoverDone ? 'Confirmed ✓' : 'Pending'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {isLenderRole ? `Borrower (${transaction.counterparty.name})` : 'Borrower (You)'}
                  </span>
                  <span
                    className={`font-mono text-mono-sm ${
                      handoverDone
                        ? 'text-success dark:text-success-container'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {handoverDone ? 'Confirmed ✓' : 'Pending'}
                  </span>
                </div>
              </div>

              {handoverDone ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-gutter-sm px-gutter-md rounded bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md cursor-not-allowed"
                >
                  Handover Completed
                </button>
              ) : (
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => setHandoverConfirmOpen(true)}
                >
                  Confirm Handover
                </Button>
              )}
            </section>

            {/* Return Confirmation */}
            <section className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Return Confirmation
                </h2>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {isLenderRole ? `Borrower (${transaction.counterparty.name})` : 'Borrower (You)'}
                  </span>
                  <span
                    className={`font-mono text-mono-sm ${
                      returnSubmitted
                        ? 'text-success dark:text-success-container'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {returnSubmitted ? 'Confirmed ✓' : 'Pending'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-body-sm">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Lender Receipt
                  </span>
                  <span
                    className={`font-mono text-mono-sm ${
                      activeStatus === 'Returned' || activeStatus === 'Completed'
                        ? 'text-success dark:text-success-container'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    {activeStatus === 'Returned' || activeStatus === 'Completed'
                      ? 'Confirmed ✓'
                      : 'Awaiting'}
                  </span>
                </div>
              </div>

              {feedbackSummary ? (
                <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Condition: {feedbackSummary.condition}
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Punctuality: {feedbackSummary.punctuality}
                  </span>
                </div>
              ) : null}

              {returnSubmitted && !isLenderRole ? (
                <button
                  type="button"
                  disabled
                  className="w-full py-gutter-sm px-gutter-md rounded bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md cursor-not-allowed"
                >
                  {activeStatus === 'Completed' || activeStatus === 'Returned'
                    ? 'Return Completed'
                    : 'Return Marked — Awaiting Lender'}
                </button>
              ) : (
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => setReturnModalOpen(true)}
                >
                  {isLenderRole ? 'Confirm Receipt & Rate' : 'Confirm Return'}
                </Button>
              )}
            </section>
          </div>
        </div>

        {/* Right Column: Resource, Dates & Contact Counterparty */}
        <aside className="flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <StatusChip tone="secondary" icon="menu_book" className="self-start">
              {transaction.formatLabel}
            </StatusChip>

            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                <Link
                  to={`/resources/${transaction.resourceId}`}
                  className="hover:text-light-primary dark:hover:text-dark-primary hover:underline"
                >
                  {transaction.title}
                </Link>
              </h2>
              <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {transaction.course}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex flex-col">
                <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Agreed handover
                </dt>
                <dd className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {transaction.handoverLabel}
                </dd>
              </div>
              <div className="flex flex-col">
                <dt className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Agreed return
                </dt>
                <dd className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {transaction.dueFullLabel}
                </dd>
              </div>
            </dl>
          </div>

          <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              {isLenderRole ? 'Borrower' : 'Lender'}
            </h2>
            <div className="flex items-center gap-gutter-sm">
              <span className="w-10 h-10 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container inline-flex items-center justify-center font-label text-label-md shrink-0">
                {transaction.counterparty.initials}
              </span>
              <div className="flex flex-col">
                <span className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  {transaction.counterparty.name}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {transaction.counterparty.rating.toFixed(1)} ★ ·{' '}
                  {transaction.counterparty.loansLabel}
                </span>
              </div>
            </div>

            <Button
              variant="primary"
              fullWidth
              icon="chat"
              onClick={() =>
                navigate(`/messages?tx=${encodeURIComponent(transaction.id)}`, {
                  state: { transaction },
                })
              }
            >
              {isLenderRole ? 'Contact Borrower' : 'Contact Lender'}
            </Button>
          </div>
        </aside>
      </div>

      {/* Handover Confirmation Dialog */}
      <ConfirmDialog
        open={handoverConfirmOpen}
        onClose={() => setHandoverConfirmOpen(false)}
        onConfirm={handleConfirmHandover}
        title="Confirm Physical Handover"
        description={`Confirm that "${transaction.title}" has been physically handed over for ${transaction.id}?`}
        confirmLabel="Confirm Handover"
      />

      {/* Return Confirmation Modal (Separate Resource Condition & Punctuality Feedback) */}
      <Modal
        open={returnModalOpen}
        onClose={() => setReturnModalOpen(false)}
        title="Confirm Resource Return"
        subtitle={`${transaction.id} · ${transaction.title} · Rate condition and punctuality separately.`}
        size="lg"
      >
        <form onSubmit={handleSubmitReturn} className="flex flex-col gap-gutter-md">
          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface mb-gutter-xs">
              Resource Condition
            </legend>
            <div className="grid grid-cols-2 gap-gutter-xs">
              {RETURN_CONDITIONS.map((condition) => (
                <label
                  key={condition}
                  className="flex items-center gap-gutter-sm p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low cursor-pointer"
                >
                  <input
                    type="radio"
                    name="return-condition"
                    value={condition}
                    checked={selectedCondition === condition}
                    onChange={() => setSelectedCondition(condition)}
                    className="text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                  />
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    {condition}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface mb-gutter-xs">
              Punctuality
            </legend>
            <div className="flex flex-col gap-gutter-xs">
              {RETURN_PUNCTUALITY.map((punctuality) => (
                <label
                  key={punctuality}
                  className="flex items-center gap-gutter-sm p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low cursor-pointer"
                >
                  <input
                    type="radio"
                    name="return-punctuality"
                    value={punctuality}
                    checked={selectedPunctuality === punctuality}
                    onChange={() => setSelectedPunctuality(punctuality)}
                    className="text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                  />
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                    {punctuality}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
            <Button variant="secondary" onClick={() => setReturnModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Submit Return Confirmation
            </Button>
          </div>
        </form>
      </Modal>

      <Toast
        open={toastState.open}
        message={toastState.message}
        onClose={() => setToastState({ open: false, message: '' })}
      />
    </>
  )
}
