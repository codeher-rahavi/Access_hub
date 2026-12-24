import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { PasswordField } from '../../components/auth/PasswordField'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../routes/hooks/useAuth'
import { useToast } from '../../routes/hooks/useToast'
import { sendVerificationOtp } from '../../routes/services/authService'
import {
  GENERAL_INSTITUTIONAL_EMAIL_FORMAT,
  isAnyInstitutionalEmail,
} from '../../routes/services/authValidation'

export default function SignIn() {
  const location = useLocation()
  const navigate = useNavigate()
  const { login } = useAuth()
  const { showToast } = useToast()

  const prefilledEmail = location.state?.verifiedEmail || ''
  const [email, setEmail] = useState(prefilledEmail)
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [authError, setAuthError] = useState('')
  const [unverifiedEmail, setUnverifiedEmail] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResendingOtp, setIsResendingOtp] = useState(false)

  useEffect(() => {
    document.title = 'AccessHub — Sign In'
  }, [])

  function handleEmailChange(event) {
    const nextEmail = event.target.value
    setEmail(nextEmail)
    if (emailError && isAnyInstitutionalEmail(nextEmail)) {
      setEmailError('')
    }
    if (authError) setAuthError('')
    if (unverifiedEmail) setUnverifiedEmail('')
  }

  function handlePasswordChange(event) {
    const nextPassword = event.target.value
    setPassword(nextPassword)
    if (passwordError && nextPassword.length > 0) {
      setPasswordError('')
    }
    if (authError) setAuthError('')
  }

  async function handleResendVerification() {
    if (!unverifiedEmail || isResendingOtp) return
    setIsResendingOtp(true)
    try {
      const result = await sendVerificationOtp({ email: unverifiedEmail })
      if (result.ok) {
        showToast('Verification code sent to your institutional email.', {
          tone: 'success',
        })
        navigate('/verify-otp', {
          state: { email: unverifiedEmail },
        })
        return
      }
      setAuthError(result.message)
      showToast(result.message, { tone: 'error' })
    } finally {
      setIsResendingOtp(false)
    }
  }

  async function handleSignIn(event) {
    event.preventDefault()
    if (isSubmitting) return

    setAuthError('')
    setUnverifiedEmail('')

    const normalizedEmail = email.trim().toLowerCase()
    let nextEmailError = ''
    let nextPasswordError = ''

    if (!normalizedEmail) {
      nextEmailError = 'Please enter your institutional email address.'
    } else if (!isAnyInstitutionalEmail(normalizedEmail)) {
      nextEmailError = `Email must be a valid @bitsathy.ac.in address (${GENERAL_INSTITUTIONAL_EMAIL_FORMAT}).`
    }

    if (!password) {
      nextPasswordError = 'Please enter your password.'
    }

    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)

    if (nextEmailError || nextPasswordError) {
      return
    }

    setIsSubmitting(true)
    try {
      const result = await login({
        email: normalizedEmail,
        password,
        rememberMe,
      })

      if (result.ok && result.user) {
        showToast('Signed in successfully!', { tone: 'success' })

        const requestedFrom = location.state?.from?.pathname
        const isManager = result.user.role === 'manager'
        const defaultTarget = isManager ? '/manager/overview' : '/discover'

        if (
          requestedFrom &&
          ((isManager && requestedFrom.startsWith('/manager')) ||
            (!isManager && !requestedFrom.startsWith('/manager')))
        ) {
          navigate(requestedFrom, { replace: true })
        } else {
          navigate(defaultTarget, { replace: true })
        }
        return
      }

      if (result.code === 'EMAIL_NOT_VERIFIED') {
        setUnverifiedEmail(normalizedEmail)
        setAuthError(result.message)
        showToast(result.message, { tone: 'warning' })
        return
      }

      if (result.status === 400 && result.errors) {
        if (result.errors.email) setEmailError(result.errors.email)
        if (result.errors.password) setPasswordError(result.errors.password)
      }

      setAuthError(result.message)
      showToast(result.message, { tone: 'error' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const headerAction = (
    <Link
      to="/sign-up"
      className="shrink-0 font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
    >
      <span className="hidden sm:inline">New to AccessHub? </span>Create account
    </Link>
  )

  return (
    <AuthLayout headerAction={headerAction}>
      <section
        aria-labelledby="signin-heading"
        className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <header className="flex flex-col gap-gutter-xs">
          <h1
            id="signin-heading"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance"
          >
            Sign in to AccessHub
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Access your campus resource catalog, active loans, and AI Tutor.
          </p>
        </header>

        <form noValidate onSubmit={handleSignIn} className="flex flex-col gap-gutter-md">
          {unverifiedEmail ? (
            <div
              role="alert"
              className="p-gutter-sm rounded-md bg-warning-container text-on-warning-container border border-warning/40 flex flex-col gap-gutter-sm"
            >
              <div className="flex items-start gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                  mark_email_unread
                </span>
                <span className="font-body text-body-sm">{authError}</span>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={isResendingOtp}
                  className="px-gutter-sm py-gutter-xs rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm disabled:opacity-60"
                >
                  {isResendingOtp ? 'Sending Code...' : 'Resend Verification Code'}
                </button>
                <Link
                  to="/verify-otp"
                  state={{ email: unverifiedEmail }}
                  className="font-label text-label-sm underline"
                >
                  Enter verification code →
                </Link>
              </div>
            </div>
          ) : authError ? (
            <div
              id="signin-credentials-error"
              role="alert"
              className="p-gutter-sm rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container flex items-start gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                error
              </span>
              <span className="font-body text-body-sm">{authError}</span>
            </div>
          ) : null}

          {/* Institutional Email */}
          <label htmlFor="signin-email" className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
              Institutional email
            </span>
            <input
              id="signin-email"
              type="email"
              required
              value={email}
              onChange={handleEmailChange}
              placeholder="studentname.cs23@bitsathy.ac.in"
              autoComplete="email"
              aria-invalid={emailError ? 'true' : undefined}
              aria-describedby={emailError ? 'signin-email-error' : undefined}
              className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
                emailError
                  ? 'border-light-error dark:border-dark-error'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            />
            {emailError ? (
              <span
                id="signin-email-error"
                role="alert"
                className="font-body text-body-sm text-light-error dark:text-dark-error"
              >
                {emailError}
              </span>
            ) : null}
          </label>

          {/* Password */}
          <PasswordField
            id="signin-password"
            label="Password"
            value={password}
            onChange={handlePasswordChange}
            placeholder="Enter your password"
            autoComplete="current-password"
            hasError={Boolean(passwordError)}
            errorMessage={passwordError}
            errorId="signin-password-error"
          />

          {/* Remember Me & Forgot Password */}
          <div className="flex items-center justify-between gap-gutter-sm">
            <label className="inline-flex items-center gap-gutter-sm cursor-pointer">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                className="rounded-sm border-light-outline dark:border-dark-outline text-light-primary dark:text-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                Remember me
              </span>
            </label>
            <Link
              to="/forgot-password"
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          {/* Sign In Button */}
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
              {isSubmitting ? 'Signing In...' : 'Sign In'}
            </span>
          </button>
        </form>

        <footer className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-gutter-xs">
          <div className="flex items-center gap-gutter-xs">
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              New student?
            </span>
            <Link
              to="/sign-up"
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              Create student account
            </Link>
          </div>
          <Link
            to="/verify-otp"
            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
          >
            Verify email
          </Link>
        </footer>
      </section>
    </AuthLayout>
  )
}
