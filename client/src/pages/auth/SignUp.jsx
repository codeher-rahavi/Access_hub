import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PasswordField } from '../../components/auth/PasswordField'
import { AuthLayout } from '../../components/layout/AuthLayout'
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
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [errors, setErrors] = useState({})
  const [isPreviewingErrors, setIsPreviewingErrors] = useState(false)
  const [validationNotice, setValidationNotice] = useState('')

  useEffect(() => {
    document.title = 'AccessHub — Student Sign Up'
  }, [])

  function clearFieldError(field) {
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
    if (validationNotice) setValidationNotice('')
  }

  function handleTogglePreviewErrors() {
    const nextPreview = !isPreviewingErrors
    setIsPreviewingErrors(nextPreview)
    setValidationNotice('')

    if (nextPreview) {
      setErrors({
        email: `Please use an email address matching ${INSTITUTIONAL_EMAIL_FORMAT}.`,
        confirmPassword: 'Passwords do not match. Please re-enter both fields.',
      })
    } else {
      setErrors({})
    }
  }

  function handleSignUp(event) {
    event.preventDefault()
    setIsPreviewingErrors(false)
    setValidationNotice('')

    const trimmedName = fullName.trim()
    const trimmedEmail = email.trim()
    const nextErrors = {}

    if (!trimmedName) {
      nextErrors.fullName = 'Please enter your full name.'
    }

    if (!trimmedEmail) {
      nextErrors.email = 'Please enter your institutional email address.'
    } else if (!isInstitutionalEmail(trimmedEmail)) {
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

    setValidationNotice(
      `Form validated for ${trimmedName} (${trimmedEmail}). Backend registration and OTP verification are not connected yet.`,
    )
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
          {validationNotice ? (
            <div
              role="status"
              className="p-gutter-sm rounded-md bg-success-container text-on-success-container flex items-start gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                check_circle
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-body text-body-sm">{validationNotice}</span>
                <Link
                  to="/verify-otp"
                  state={{ email: email.trim() }}
                  className="font-label text-label-sm underline self-start"
                >
                  Continue to Email OTP Verification (Preview) →
                </Link>
              </div>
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
                } else if (validationNotice) {
                  setValidationNotice('')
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
              if (errors.password && nextPw.length >= 8) {
                clearFieldError('password')
              } else if (validationNotice) {
                setValidationNotice('')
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
              } else if (validationNotice) {
                setValidationNotice('')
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
            className="w-full mt-gutter-xs inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
          >
            <span className="font-label text-label-lg">Create Account</span>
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
          <button
            type="button"
            onClick={handleTogglePreviewErrors}
            id="preview-validation-btn"
            className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            {isPreviewingErrors ? 'Clear errors' : 'Preview errors'}
          </button>
        </footer>
      </section>
    </AuthLayout>
  )
}
