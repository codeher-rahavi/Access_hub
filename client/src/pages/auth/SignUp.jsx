import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PasswordField } from '../../components/auth/PasswordField'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useToast } from '../../routes/hooks/useToast'
import {
  registerStudentAccount,
  sendVerificationOtp,
} from '../../routes/services/authService'
import {
  INSTITUTIONAL_EMAIL_FORMAT,
  isInstitutionalEmail,
} from '../../routes/services/authValidation'

const DEPARTMENTS = [
  'Computer Science',
  'Biology & Chemistry',
  'Mathematics',
  'Economics',
  'Engineering',
  'Humanities',
]

const ACADEMIC_YEARS = ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Graduate']

export default function SignUp() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [errors, setErrors] = useState({})
  const [pendingResendEmail, setPendingResendEmail] = useState('')
  const [isResendingOtp, setIsResendingOtp] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [serverError, setServerError] = useState('')

  useEffect(() => {
    document.title = 'AccessHub — Student Sign Up'
  }, [])

  function clearStatusMessages() {
    if (serverError) setServerError('')
  }

  function clearFieldError(field) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
    clearStatusMessages()
  }

  async function handleResendAfterPartialFailure() {
    if (!pendingResendEmail || isResendingOtp) return
    setIsResendingOtp(true)
    setServerError('')
    try {
      const resendResult = await sendVerificationOtp({ email: pendingResendEmail })
      if (resendResult.ok) {
        showToast(
          'Verification code sent! Check your institutional email.',
          { tone: 'success' },
        )
        navigate('/verify-otp', {
          state: { email: pendingResendEmail },
        })
        return
      }
      setServerError(resendResult.message)
      showToast(resendResult.message, { tone: 'error' })
    } finally {
      setIsResendingOtp(false)
    }
  }

  async function handleSignUp(event) {
    event.preventDefault()
    if (isSubmitting) return

    setServerError('')

    const trimmedName = fullName.trim()
    const normalizedEmail = email.trim().toLowerCase()
    const nextErrors = {}

    if (!trimmedName) {
      nextErrors.fullName = 'Please enter your full name.'
    } else if (trimmedName.length > 120) {
      nextErrors.fullName = 'Full name must be 120 characters or fewer.'
    }

    if (!normalizedEmail) {
      nextErrors.email = 'Please enter your institutional email address.'
    } else if (!isInstitutionalEmail(normalizedEmail)) {
      nextErrors.email = `Please use an email address matching ${INSTITUTIONAL_EMAIL_FORMAT}.`
    }

    if (!department) {
      nextErrors.department = 'Please select your department.'
    }

    if (!academicYear) {
      nextErrors.academicYear = 'Please select your academic year.'
    }

    if (!password) {
      nextErrors.password = 'Please create a password.'
    } else if (password.length < 8) {
      nextErrors.password = 'Password must be at least 8 characters.'
    } else if (password.length > 128) {
      nextErrors.password = 'Password must be 128 characters or fewer.'
    }

    if (!confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your password.'
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = 'Passwords do not match. Please re-enter both fields.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    setIsSubmitting(true)
    try {
      const result = await registerStudentAccount({
        fullName: trimmedName,
        email: normalizedEmail,
        department,
        academicYear,
        password,
        confirmPassword,
      })

      if (result.ok) {
        const createdEmail = result.user?.email || normalizedEmail
        if (result.otpSent) {
          setPendingResendEmail('')
          showToast(
            'Account created successfully! Verification code sent to your institutional email.',
            { tone: 'success' },
          )
          navigate('/verify-otp', {
            state: { email: createdEmail },
          })
          return
        }

        // Account persisted in MongoDB, but email delivery failed — stay here for honest recovery.
        setPendingResendEmail(createdEmail)
        setServerError(result.message)
        showToast(result.message, { tone: 'warning' })
        return
      }

      if (result.status === 400 && result.errors && Object.keys(result.errors).length > 0) {
        const backendFieldErrors = {}
        const formFields = [
          'fullName',
          'email',
          'department',
          'academicYear',
          'password',
          'confirmPassword',
        ]
        for (const field of formFields) {
          if (result.errors[field]) {
            backendFieldErrors[field] = result.errors[field]
          }
        }
        if (Object.keys(backendFieldErrors).length > 0) {
          setErrors(backendFieldErrors)
        }
      }

      if (result.status === 409) {
        setErrors((prev) => ({
          ...prev,
          email: result.message,
        }))
      }

      setServerError(result.message)
      showToast(result.message, { tone: 'error' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const headerAction = (
    <Link
      to="/sign-in"
      className="shrink-0 font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
    >
      <span className="hidden sm:inline">Already have an account? </span>Sign in
    </Link>
  )

  return (
    <AuthLayout
      headerAction={headerAction}
      footerNote="AccessHub is an independent student-run platform. Manager privileges are provisioned internally by authorized administrators."
    >
      <section
        aria-labelledby="signup-heading"
        className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <header className="flex flex-col gap-gutter-xs">
          <h1
            id="signup-heading"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance"
          >
            Create student account
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Register with your institutional email to share and borrow campus resources.
          </p>
        </header>

        <form id="signup-form" noValidate onSubmit={handleSignUp} className="flex flex-col gap-gutter-md">
          {pendingResendEmail ? (
            <div
              role="status"
              className="p-gutter-sm rounded-md bg-warning-container text-on-warning-container border border-warning/40 flex flex-col gap-gutter-sm"
            >
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  warning
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-md">
                    Pending verification for {pendingResendEmail}
                  </span>
                  <span className="font-body text-body-sm">
                    {serverError ||
                      'Your account is saved as unverified, but we could not send the email code.'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleResendAfterPartialFailure}
                  disabled={isResendingOtp}
                  className="px-gutter-sm py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-60"
                >
                  {isResendingOtp ? 'Sending Code...' : 'Resend Verification Code'}
                </button>
                <Link
                  to="/verify-otp"
                  state={{ email: pendingResendEmail }}
                  className="font-label text-label-sm underline"
                >
                  Open Verification Screen →
                </Link>
              </div>
            </div>
          ) : serverError ? (
            <div
              role="alert"
              className="p-gutter-sm rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container flex items-start gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                error
              </span>
              <span className="font-body text-body-sm">{serverError}</span>
            </div>
          ) : null}

          {/* Full Name */}
          <label htmlFor="signup-fullname" className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Full name
            </span>
            <input
              id="signup-fullname"
              type="text"
              required
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value)
                clearFieldError('fullName')
              }}
              placeholder="Jordan Alvarez"
              autoComplete="name"
              aria-invalid={errors.fullName ? 'true' : undefined}
              aria-describedby={errors.fullName ? 'signup-fullname-error' : undefined}
              className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
                errors.fullName
                  ? 'border-light-error dark:border-dark-error'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            />
            {errors.fullName ? (
              <span
                id="signup-fullname-error"
                role="alert"
                className="font-body text-body-sm text-light-error dark:text-dark-error"
              >
                {errors.fullName}
              </span>
            ) : null}
          </label>

          {/* Institutional Email */}
          <label htmlFor="signup-email" className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Institutional email address
            </span>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(event) => {
                const nextEmail = event.target.value
                setEmail(nextEmail)
                if (errors.email && isInstitutionalEmail(nextEmail)) {
                  clearFieldError('email')
                } else {
                  clearStatusMessages()
                }
              }}
              placeholder="studentname.cs23@bitsathy.ac.in"
              autoComplete="email"
              aria-invalid={errors.email ? 'true' : undefined}
              aria-describedby={
                errors.email ? 'signup-email-hint signup-email-error' : 'signup-email-hint'
              }
              className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
                errors.email
                  ? 'border-light-error dark:border-dark-error'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            />
            <span
              id="signup-email-hint"
              className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Format: {INSTITUTIONAL_EMAIL_FORMAT}
            </span>
            {errors.email ? (
              <span
                id="signup-email-error"
                role="alert"
                className="font-body text-body-sm text-light-error dark:text-dark-error"
              >
                {errors.email}
              </span>
            ) : null}
          </label>

          {/* Department & Academic Year */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label htmlFor="signup-department" className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Department
              </span>
              <select
                id="signup-department"
                required
                value={department}
                onChange={(event) => {
                  setDepartment(event.target.value)
                  clearFieldError('department')
                }}
                aria-invalid={errors.department ? 'true' : undefined}
                aria-describedby={errors.department ? 'signup-department-error' : undefined}
                className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
                  errors.department
                    ? 'border-light-error dark:border-dark-error'
                    : 'border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <option value="">Select department</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
              {errors.department ? (
                <span
                  id="signup-department-error"
                  role="alert"
                  className="font-body text-body-sm text-light-error dark:text-dark-error"
                >
                  {errors.department}
                </span>
              ) : null}
            </label>

            <label htmlFor="signup-year" className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Academic year
              </span>
              <select
                id="signup-year"
                required
                value={academicYear}
                onChange={(event) => {
                  setAcademicYear(event.target.value)
                  clearFieldError('academicYear')
                }}
                aria-invalid={errors.academicYear ? 'true' : undefined}
                aria-describedby={errors.academicYear ? 'signup-year-error' : undefined}
                className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
                  errors.academicYear
                    ? 'border-light-error dark:border-dark-error'
                    : 'border-light-outline-variant dark:border-dark-outline-variant'
                }`}
              >
                <option value="">Select year</option>
                {ACADEMIC_YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              {errors.academicYear ? (
                <span
                  id="signup-year-error"
                  role="alert"
                  className="font-body text-body-sm text-light-error dark:text-dark-error"
                >
                  {errors.academicYear}
                </span>
              ) : null}
            </label>
          </div>

          {/* Password */}
          <PasswordField
            id="signup-password"
            label="Password"
            value={password}
            onChange={(event) => {
              const nextPw = event.target.value
              setPassword(nextPw)
              if (errors.password && nextPw.length >= 8 && nextPw.length <= 128) {
                clearFieldError('password')
              } else {
                clearStatusMessages()
              }
              if (errors.confirmPassword && nextPw === confirmPassword) {
                clearFieldError('confirmPassword')
              }
            }}
            placeholder="At least 8 characters"
            autoComplete="new-password"
            hasError={Boolean(errors.password)}
            errorMessage={errors.password}
            errorId="signup-password-error"
          />

          {/* Confirm Password */}
          <PasswordField
            id="signup-confirm-password"
            label="Confirm password"
            value={confirmPassword}
            onChange={(event) => {
              const nextConfirm = event.target.value
              setConfirmPassword(nextConfirm)
              if (errors.confirmPassword && nextConfirm === password) {
                clearFieldError('confirmPassword')
              } else {
                clearStatusMessages()
              }
            }}
            placeholder="Re-enter your password"
            autoComplete="new-password"
            hasError={Boolean(errors.confirmPassword)}
            errorMessage={errors.confirmPassword}
            errorId="signup-confirm-password-error"
          />

          {/* Create Account Button */}
          <button
            data-component-id="button-primary"
            data-component-type="button"
            data-component-variant="primary"
            type="submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
            className="w-full mt-gutter-xs inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
          >
            <span className="font-label text-label-lg">
              {isSubmitting ? 'Creating Account...' : 'Create Account'}
            </span>
          </button>
        </form>

        <footer className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Already registered?
            </span>
            <Link
              to="/sign-in"
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              Sign in
            </Link>
          </div>
          <Link
            to="/verify-otp"
            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
          >
            Verify existing code
          </Link>
        </footer>
      </section>
    </AuthLayout>
  )
}
