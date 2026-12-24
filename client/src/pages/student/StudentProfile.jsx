import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { ConfirmDialog } from '../../components/common/ConfirmDialog'
import { StatusChip } from '../../components/common/StatusChip'
import { Toast } from '../../components/common/Toast'
import { useAuth } from '../../routes/hooks/useAuth'
import { useTheme } from '../../routes/hooks/useTheme'
import { useToast } from '../../routes/hooks/useToast'
import {
  PROFILE_ACADEMIC_YEARS,
  PROFILE_DEPARTMENTS,
  getInitialStudentProfile,
  saveNotificationPreferencesLocally,
  saveStudentProfileLocally,
  validatePasswordChange,
  validateProfileFields,
} from '../../routes/services/studentProfileService'

const STATE_PREVIEW_OPTIONS = [
  { id: 'view', label: 'View' },
  { id: 'edit', label: 'Edit Profile' },
  { id: 'saved', label: 'Saved' },
  { id: 'error', label: 'Error' },
  { id: 'signout', label: 'Sign Out Dialog' },
]

const NOTIFICATION_ITEMS = [
  {
    key: 'borrowAndHandover',
    title: 'Borrow request & handover updates',
    description:
      'Email and in-app alerts when someone requests or approves a resource.',
  },
  {
    key: 'returnReminders',
    title: 'Return due reminders',
    description:
      'Receive 24-hour and due-day reminders for active loans.',
  },
  {
    key: 'messagingDigest',
    title: 'In-app messaging digest',
    description:
      'Daily summary of unread peer messages regarding active pickups.',
  },
]

function buildFormDraft(profile) {
  return {
    fullName: profile.fullName,
    phone: profile.phone,
    department: profile.department,
    academicYear: profile.academicYear,
    pickupLocation: profile.pickupLocation,
  }
}

export default function StudentProfile() {
  const navigate = useNavigate()
  const { logout } = useAuth()
  const { showToast: showGlobalToast } = useToast()
  const { theme, setTheme } = useTheme()
  const fullNameInputRef = useRef(null)

  const [profile, setProfile] = useState(() => getInitialStudentProfile())
  const [formDraft, setFormDraft] = useState(() =>
    buildFormDraft(getInitialStudentProfile()),
  )
  const [isEditing, setIsEditing] = useState(false)
  const [bannerState, setBannerState] = useState({ type: null, message: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [signOutOpen, setSignOutOpen] = useState(false)

  // Local 'system' tracking without altering ThemeContext persistence
  const [systemThemeMode, setSystemThemeMode] = useState({
    active: false,
    resolvedTheme: theme,
  })

  // Password section state
  const [passwordPanelOpen, setPasswordPanelOpen] = useState(false)
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })
  const [passwordError, setPasswordError] = useState('')

  const [toast, setToast] = useState({
    open: false,
    message: '',
    tone: 'inverse',
    icon: 'check_circle',
  })

  const showToast = (message, tone = 'inverse', icon = 'check_circle') => {
    setToast({ open: true, message, tone, icon })
  }

  const dismissToast = () => {
    setToast((prev) => ({ ...prev, open: false }))
  }

  const activeThemeMode =
    systemThemeMode.active && systemThemeMode.resolvedTheme === theme
      ? 'system'
      : theme

  const activePreviewState = signOutOpen
    ? 'signout'
    : bannerState.type === 'error'
      ? 'error'
      : bannerState.type === 'saved'
        ? 'saved'
        : isEditing
          ? 'edit'
          : 'view'

  const enterEditMode = (shouldFocus = false) => {
    setFormDraft(buildFormDraft(profile))
    setFieldErrors({})
    setBannerState({ type: null, message: '' })
    setIsEditing(true)
    if (shouldFocus) {
      setTimeout(() => {
        fullNameInputRef.current?.focus()
      }, 0)
    }
  }

  const handleStatePreviewSelect = (stateId) => {
    setSignOutOpen(false)
    if (stateId === 'view') {
      setFormDraft(buildFormDraft(profile))
      setFieldErrors({})
      setBannerState({ type: null, message: '' })
      setIsEditing(false)
      return
    }
    if (stateId === 'edit') {
      enterEditMode(true)
      return
    }
    if (stateId === 'saved') {
      setFieldErrors({})
      setIsEditing(false)
      setBannerState({
        type: 'saved',
        message:
          'Your campus handover preferences and contact information are now active.',
      })
      return
    }
    if (stateId === 'error') {
      setIsEditing(true)
      setFieldErrors({
        phone: 'Enter a valid campus or mobile phone number.',
      })
      setBannerState({
        type: 'error',
        message: 'Please provide a valid full name and campus contact phone number.',
      })
      return
    }
    if (stateId === 'signout') {
      setSignOutOpen(true)
    }
  }

  const handleFieldChange = (field, value) => {
    setFormDraft((prev) => ({ ...prev, [field]: value }))
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev }
        delete next[field]
        return next
      })
    }
  }

  const handleCancelEdit = () => {
    setFormDraft(buildFormDraft(profile))
    setFieldErrors({})
    setBannerState({ type: null, message: '' })
    setIsEditing(false)
  }

  const handleSaveProfile = (event) => {
    event.preventDefault()
    const validation = validateProfileFields({
      fullName: formDraft.fullName,
      phone: formDraft.phone,
    })

    if (!validation.isValid) {
      setFieldErrors(validation.errors)
      setBannerState({
        type: 'error',
        message: 'Please provide a valid full name and campus contact phone number.',
      })
      return
    }

    const updated = saveStudentProfileLocally(profile, formDraft)
    setProfile(updated)
    setFormDraft(buildFormDraft(updated))
    setFieldErrors({})
    setIsEditing(false)
    setBannerState({
      type: 'saved',
      message:
        'Your campus handover preferences and contact information are now active.',
    })
    showToast('Profile details updated locally', 'success', 'check_circle')
  }

  const handleThemeSelection = (mode) => {
    if (mode === 'system') {
      const prefersDark =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
      const resolved = prefersDark ? 'dark' : 'light'
      setSystemThemeMode({ active: true, resolvedTheme: resolved })
      setTheme(resolved)
      showToast(`Theme synced to system (${resolved})`, 'inverse', 'contrast')
      return
    }

    setSystemThemeMode({ active: false, resolvedTheme: mode })
    setTheme(mode)
    showToast(
      `Switched to ${mode === 'dark' ? 'Dark' : 'Light'} mode`,
      'inverse',
      mode === 'dark' ? 'dark_mode' : 'light_mode',
    )
  }

  const handleToggleNotification = (key) => {
    const nextValue = !profile.notifications[key]
    const updated = saveNotificationPreferencesLocally(profile, {
      [key]: nextValue,
    })
    setProfile(updated)
    showToast('Notification preference updated', 'inverse', 'notifications')
  }

  const handleTogglePasswordPanel = () => {
    setPasswordPanelOpen((prev) => !prev)
    setPasswordError('')
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    })
  }

  const handlePasswordSubmit = (event) => {
    event.preventDefault()
    const validation = validatePasswordChange(passwordForm)
    if (!validation.isValid) {
      setPasswordError(validation.error)
      return
    }

    setPasswordError('')
    setPasswordForm({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    })
    setPasswordPanelOpen(false)
    showToast(
      'Password update verified locally (connect backend to persist)',
      'success',
      'lock_reset',
    )
  }

  const handleConfirmSignOut = async () => {
    setSignOutOpen(false)
    await logout()
    showGlobalToast('Signed out successfully.', { tone: 'info' })
    navigate('/sign-in', { replace: true })
  }

  const inputBaseClass =
    'w-full px-gutter-md py-gutter-sm rounded border font-body text-body-md transition-colors duration-state-change ease-state-change focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary'

  const editableInputClass = (hasError) =>
    `${inputBaseClass} ${
      isEditing
        ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface'
        : 'bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-default'
    } ${
      hasError
        ? 'border-light-error dark:border-dark-error'
        : 'border-light-outline-variant dark:border-dark-outline-variant'
    }`

  const readonlyInputClass =
    `${inputBaseClass} bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant cursor-not-allowed font-mono`

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Title & State Preview Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tracking-tight text-balance">
            Student Profile &amp; Account Settings
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs text-pretty">
            Manage your campus identity, peer lending preferences, and security settings.
          </p>
        </div>

        {/* Interactive State Switcher matching Stitch */}
        <div
          className="inline-flex flex-wrap items-center gap-gutter-xs bg-light-surface-container-low dark:bg-dark-surface-container-low p-gutter-xs rounded-md border border-light-outline-variant dark:border-dark-outline-variant self-start sm:self-auto"
          role="group"
          aria-label="Preview profile page states"
        >
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-sm uppercase tracking-wider">
            State:
          </span>
          {STATE_PREVIEW_OPTIONS.map((option) => {
            const isSelected = activePreviewState === option.id
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => handleStatePreviewSelect(option.id)}
                className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
                  isSelected
                    ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-primary dark:text-dark-primary shadow-sm border border-light-outline-variant dark:border-dark-outline-variant'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {option.label}
              </button>
            )
          })}
        </div>
      </div>

      {/* Feedback Banners */}
      {bannerState.type === 'saved' ? (
        <AlertBanner
          tone="success"
          title="Profile changes saved"
          message={bannerState.message}
          onDismiss={() => setBannerState({ type: null, message: '' })}
        />
      ) : null}

      {bannerState.type === 'error' ? (
        <AlertBanner
          tone="error"
          title="Unable to save changes"
          message={bannerState.message}
          onDismiss={() => setBannerState({ type: null, message: '' })}
        />
      ) : null}

      {/* Two-Column Main Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left Column: Identity Card + Reputation Summary */}
        <div className="lg:col-span-4 flex flex-col gap-gutter-lg">
          {/* Student Identity Card */}
          <section
            aria-label="Student identity summary"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-start gap-gutter-md">
              <div className="w-16 h-16 rounded-full bg-light-primary-container dark:bg-dark-primary-container text-light-on-primary-container dark:text-dark-on-primary-container flex items-center justify-center font-headline text-headline-md shrink-0">
                {profile.initials}
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
                  {profile.fullName}
                </h2>
                <p className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate mt-gutter-xs">
                  {profile.email}
                </p>
                <div className="flex flex-wrap items-center gap-gutter-xs mt-gutter-sm">
                  <StatusChip tone="success" icon="verified">
                    Verified Student
                  </StatusChip>
                  <StatusChip tone="neutral" mono>
                    {profile.studentId}
                  </StatusChip>
                </div>
              </div>
            </div>

            <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm text-body-sm">
                <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Department
                </span>
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface text-right">
                  {profile.department}
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm text-body-sm">
                <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Academic Year
                </span>
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface text-right">
                  {profile.academicYear}
                </span>
              </div>
              <div className="flex items-center justify-between gap-gutter-sm text-body-sm">
                <span className="font-body text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Account Scope
                </span>
                <span className="font-label text-label-md text-light-primary dark:text-dark-primary text-right">
                  Borrow &amp; Share Enabled
                </span>
              </div>
            </div>

            <div className="pt-gutter-xs">
              <Button
                variant="secondary"
                icon="edit"
                fullWidth
                onClick={() => enterEditMode(true)}
              >
                Edit Profile
              </Button>
            </div>
          </section>

          {/* Reputation Summary Card */}
          <section
            aria-label="Reputation summary"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                Reputation Summary
              </h2>
              <StatusChip tone="primary" icon="verified_user">
                {profile.reputation.badge}
              </StatusChip>
            </div>

            <div className="flex items-baseline gap-gutter-sm">
              <span className="font-headline text-display-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {profile.reputation.overall}
              </span>
              <span
                className="material-symbols-outlined text-title-lg text-warning"
                aria-hidden="true"
              >
                star
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                across {profile.reputation.completedLoans} completed loans
              </span>
            </div>

            <div className="flex flex-col gap-gutter-md pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between text-label-md">
                  <span className="font-label text-light-on-surface dark:text-dark-on-surface">
                    Book &amp; Equipment Condition
                  </span>
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                    {profile.reputation.conditionScore}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                  <div
                    className="h-full rounded-full bg-light-primary dark:bg-dark-primary"
                    style={{ width: '99%' }}
                  />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {profile.reputation.conditionDetail}
                </span>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between text-label-md">
                  <span className="font-label text-light-on-surface dark:text-dark-on-surface">
                    On-Time Return Punctuality
                  </span>
                  <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary tabular-nums">
                    {profile.reputation.punctualityScore}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden">
                  <div
                    className="h-full rounded-full bg-light-primary dark:bg-dark-primary"
                    style={{ width: '95%' }}
                  />
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {profile.reputation.punctualityDetail}
                </span>
              </div>
            </div>

            <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <Link
                to="/analytics"
                className="inline-flex items-center gap-gutter-xs font-label text-label-md text-light-primary dark:text-dark-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary rounded"
              >
                <span>View full rating history</span>
                <span
                  className="material-symbols-outlined text-label-lg"
                  aria-hidden="true"
                >
                  arrow_forward
                </span>
              </Link>
            </div>
          </section>
        </div>

        {/* Right Column: Stats, Profile Form, Preferences, Security */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Account Statistics Section */}
          <section aria-label="Account statistics">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-md">
              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Resources Shared
                </span>
                <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {profile.stats.sharedTotal}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {profile.stats.sharedBreakdown}
                </span>
              </div>

              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Resources Borrowed
                </span>
                <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                  {profile.stats.borrowedTotal}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {profile.stats.activeLoansNote}
                </span>
              </div>

              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Successful Returns
                </span>
                <span className="font-headline text-headline-lg text-success tabular-nums">
                  {profile.stats.returnedTotal}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {profile.stats.punctualityRate}
                </span>
              </div>

              <div className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Average Rating
                </span>
                <div className="flex items-center gap-gutter-xs">
                  <span className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {profile.stats.avgRating}
                  </span>
                  <span
                    className="material-symbols-outlined text-title-md text-warning"
                    aria-hidden="true"
                  >
                    star
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {profile.stats.reviewCount}
                </span>
              </div>
            </div>
          </section>

          {/* Personal & Academic Details (Editable Profile Form) */}
          <section
            aria-label="Personal and academic details"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg"
          >
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm mb-gutter-md">
              <div>
                <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                  Personal &amp; Academic Details
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Update how other verified students see and reach you during handovers.
                </p>
              </div>
              {!isEditing ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon="edit"
                  onClick={() => enterEditMode(true)}
                >
                  Edit Details
                </Button>
              ) : null}
            </div>

            <form
              onSubmit={handleSaveProfile}
              noValidate
              className="flex flex-col gap-gutter-md"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                {/* Full Name */}
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="profile-fullname"
                    className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Full name{' '}
                    <span className="text-light-error dark:text-dark-error">*</span>
                  </label>
                  <input
                    ref={fullNameInputRef}
                    id="profile-fullname"
                    type="text"
                    value={isEditing ? formDraft.fullName : profile.fullName}
                    readOnly={!isEditing}
                    onChange={(e) => handleFieldChange('fullName', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.fullName)}
                    className={editableInputClass(Boolean(fieldErrors.fullName))}
                  />
                  {fieldErrors.fullName ? (
                    <span className="font-body text-body-sm text-light-error dark:text-dark-error">
                      {fieldErrors.fullName}
                    </span>
                  ) : null}
                </div>

                {/* Student ID (Read-only) */}
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <label
                      htmlFor="profile-student-id"
                      className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      Student ID
                    </label>
                    <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span
                        className="material-symbols-outlined text-label-md"
                        aria-hidden="true"
                      >
                        lock
                      </span>
                      Read-only
                    </span>
                  </div>
                  <input
                    id="profile-student-id"
                    type="text"
                    value={profile.studentId}
                    readOnly
                    disabled
                    className={readonlyInputClass}
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Verified by university registrar.
                  </span>
                </div>

                {/* Institutional Email (Read-only) */}
                <div className="sm:col-span-2 flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between gap-gutter-xs">
                    <label
                      htmlFor="profile-email"
                      className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                    >
                      Institutional email
                    </label>
                    <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      <span
                        className="material-symbols-outlined text-label-md"
                        aria-hidden="true"
                      >
                        lock
                      </span>
                      Read-only
                    </span>
                  </div>
                  <input
                    id="profile-email"
                    type="email"
                    value={profile.email}
                    readOnly
                    disabled
                    className={readonlyInputClass}
                  />
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    University-issued email cannot be changed directly.
                  </span>
                </div>

                {/* Contact Phone */}
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="profile-phone"
                    className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Contact phone{' '}
                    <span className="text-light-error dark:text-dark-error">*</span>
                  </label>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={isEditing ? formDraft.phone : profile.phone}
                    readOnly={!isEditing}
                    onChange={(e) => handleFieldChange('phone', e.target.value)}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    className={editableInputClass(Boolean(fieldErrors.phone))}
                  />
                  {fieldErrors.phone ? (
                    <span className="font-body text-body-sm text-light-error dark:text-dark-error">
                      {fieldErrors.phone}
                    </span>
                  ) : null}
                </div>

                {/* Department */}
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="profile-department"
                    className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Department
                  </label>
                  <select
                    id="profile-department"
                    value={isEditing ? formDraft.department : profile.department}
                    disabled={!isEditing}
                    onChange={(e) => handleFieldChange('department', e.target.value)}
                    className={`${editableInputClass(false)} disabled:opacity-100`}
                  >
                    {PROFILE_DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Academic Year */}
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="profile-year"
                    className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Academic year
                  </label>
                  <select
                    id="profile-year"
                    value={isEditing ? formDraft.academicYear : profile.academicYear}
                    disabled={!isEditing}
                    onChange={(e) => handleFieldChange('academicYear', e.target.value)}
                    className={`${editableInputClass(false)} disabled:opacity-100`}
                  >
                    {PROFILE_ACADEMIC_YEARS.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Preferred Campus Handover Location */}
                <div className="sm:col-span-2 flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="profile-pickup"
                    className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface"
                  >
                    Preferred campus handover location
                  </label>
                  <div className="relative">
                    <span
                      className="material-symbols-outlined text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    >
                      location_on
                    </span>
                    <input
                      id="profile-pickup"
                      type="text"
                      value={
                        isEditing ? formDraft.pickupLocation : profile.pickupLocation
                      }
                      readOnly={!isEditing}
                      onChange={(e) =>
                        handleFieldChange('pickupLocation', e.target.value)
                      }
                      className={`${editableInputClass(false)} pl-10`}
                    />
                  </div>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Shown to lenders or borrowers after a borrow request is approved.
                  </span>
                </div>
              </div>

              {isEditing ? (
                <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-end gap-gutter-sm">
                  <Button variant="secondary" onClick={handleCancelEdit}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" icon="save">
                    Save Changes
                  </Button>
                </div>
              ) : null}
            </form>
          </section>

          {/* Preferences & Notifications Card */}
          <section
            aria-label="Preferences and notifications"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Preferences &amp; Notifications
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Control your display theme and campus activity alerts.
              </p>
            </div>

            {/* Theme Preference */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div>
                <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Theme preference
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Choose how AccessHub looks on this device.
                </p>
              </div>
              <div
                className="inline-flex items-center p-gutter-xs rounded bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant self-start sm:self-auto"
                role="group"
                aria-label="Theme preference"
              >
                {[
                  { id: 'light', label: 'Light', icon: 'light_mode' },
                  { id: 'dark', label: 'Dark', icon: 'dark_mode' },
                  { id: 'system', label: 'System', icon: 'contrast' },
                ].map((opt) => {
                  const selected = activeThemeMode === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleThemeSelection(opt.id)}
                      aria-pressed={selected}
                      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm font-label text-label-md transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary ${
                        selected
                          ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-primary dark:text-dark-primary shadow-sm'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                      }`}
                    >
                      <span
                        className="material-symbols-outlined text-label-lg"
                        aria-hidden="true"
                      >
                        {opt.icon}
                      </span>
                      {opt.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Notification Checkboxes */}
            <div className="flex flex-col gap-gutter-md">
              {NOTIFICATION_ITEMS.map((item) => {
                const checked = Boolean(profile.notifications[item.key])
                return (
                  <label
                    key={item.key}
                    className="flex items-start justify-between gap-gutter-md cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                        {item.title}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.description}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleNotification(item.key)}
                      className="mt-1 h-4 w-4 rounded border-light-outline-variant dark:border-dark-outline-variant accent-light-primary dark:accent-dark-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary shrink-0"
                    />
                  </label>
                )
              })}
            </div>
          </section>

          {/* Security & Session Card */}
          <section
            aria-label="Security and session"
            className="bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div>
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Security &amp; Session
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Protect your AccessHub credentials and active browser session.
              </p>
            </div>

            {/* Password Section */}
            <div className="flex flex-col gap-gutter-md pb-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
                <div>
                  <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                    Password
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Update your campus portal login password regularly.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon="lock_reset"
                  onClick={handleTogglePasswordPanel}
                >
                  {passwordPanelOpen ? 'Close Password Form' : 'Change Password'}
                </Button>
              </div>

              {passwordPanelOpen ? (
                <form
                  onSubmit={handlePasswordSubmit}
                  className="bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-md"
                >
                  {passwordError ? (
                    <AlertBanner tone="error" message={passwordError} />
                  ) : null}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor="current-password"
                        className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                      >
                        Current password
                      </label>
                      <input
                        id="current-password"
                        type="password"
                        value={passwordForm.currentPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            currentPassword: e.target.value,
                          }))
                        }
                        className={`${inputBaseClass} bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant`}
                      />
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor="new-password"
                        className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                      >
                        New password
                      </label>
                      <input
                        id="new-password"
                        type="password"
                        placeholder="Min 8 characters"
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            newPassword: e.target.value,
                          }))
                        }
                        className={`${inputBaseClass} bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant`}
                      />
                    </div>

                    <div className="flex flex-col gap-gutter-xs">
                      <label
                        htmlFor="confirm-password"
                        className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
                      >
                        Confirm new password
                      </label>
                      <input
                        id="confirm-password"
                        type="password"
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm((prev) => ({
                            ...prev,
                            confirmPassword: e.target.value,
                          }))
                        }
                        className={`${inputBaseClass} bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-gutter-sm">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleTogglePasswordPanel}
                    >
                      Cancel
                    </Button>
                    <Button variant="primary" size="sm" type="submit">
                      Update Password
                    </Button>
                  </div>
                </form>
              ) : null}
            </div>

            {/* Sign Out Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
              <div>
                <p className="font-label text-label-lg text-light-on-surface dark:text-dark-on-surface">
                  Sign out of this device
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Ends your current session on this browser.
                </p>
              </div>
              <Button
                variant="danger"
                size="sm"
                icon="logout"
                onClick={() => setSignOutOpen(true)}
              >
                Sign Out
              </Button>
            </div>
          </section>
        </div>
      </div>

      {/* Sign Out Confirmation Modal */}
      <ConfirmDialog
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        onConfirm={handleConfirmSignOut}
        title="Sign out of AccessHub?"
        description="You will need to sign in again with your @bitsathy.ac.in institutional credentials to manage active loans or send pickup messages."
        confirmLabel="Sign Out"
        cancelLabel="Stay Signed In"
        confirmVariant="danger"
      />

      <Toast
        open={toast.open}
        message={toast.message}
        tone={toast.tone}
        icon={toast.icon}
        onClose={dismissToast}
      />
    </div>
  )
}
