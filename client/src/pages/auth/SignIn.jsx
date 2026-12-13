import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { PasswordField } from '../../components/auth/PasswordField'
import { AuthLayout } from '../../components/layout/AuthLayout'
import {
  INSTITUTIONAL_EMAIL_FORMAT,
  isInstitutionalEmail,
} from '../../routes/services/authValidation'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [rememberMe, setRememberMe] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [showCredentialsError, setShowCredentialsError] = useState(false)
  const [isPreviewingError, setIsPreviewingError] = useState(false)
  const [validationNotice, setValidationNotice] = useState('')

  useEffect(() => {
    document.title = 'AccessHub — Student Sign In'
  }, [])

  function handleEmailChange(event) {
    const nextEmail = event.target.value
    setEmail(nextEmail)
    if (emailError && isInstitutionalEmail(nextEmail)) {
      setEmailError('')
    }
    if (validationNotice) setValidationNotice('')
  }

  function handlePasswordChange(event) {
    const nextPassword = event.target.value
    setPassword(nextPassword)
    if (passwordError && nextPassword.length >= 6) {
      setPasswordError('')
    }
    if (showCredentialsError && !isPreviewingError) {
      setShowCredentialsError(false)
    }
    if (validationNotice) setValidationNotice('')
  }

  function handleTogglePreviewError() {
    const nextPreview = !isPreviewingError
    setIsPreviewingError(nextPreview)
    setValidationNotice('')
    if (nextPreview) {
      setEmailError(`Email must follow your institutional format (${INSTITUTIONAL_EMAIL_FORMAT}).`)
      setPasswordError('')
      setShowCredentialsError(true)
    } else {
      setEmailError('')
      setPasswordError('')
      setShowCredentialsError(false)
    }
  }

  function handleSignIn(event) {
    event.preventDefault()
    setIsPreviewingError(false)
    setValidationNotice('')

    const trimmedEmail = email.trim()
    let nextEmailError = ''
    let nextPasswordError = ''
    let nextCredentialsError = false

    if (!trimmedEmail) {
      nextEmailError = 'Please enter your institutional email address.'
    } else if (!isInstitutionalEmail(trimmedEmail)) {
      nextEmailError = `Email must follow your institutional format (${INSTITUTIONAL_EMAIL_FORMAT}).`
    }

    if (!password) {
      nextPasswordError = 'Please enter your password.'
      nextCredentialsError = true
    } else if (password.length < 6) {
      nextPasswordError = 'Password must be at least 6 characters.'
      nextCredentialsError = true
    }

    setEmailError(nextEmailError)
    setPasswordError(nextPasswordError)
    setShowCredentialsError(nextCredentialsError)

    if (nextEmailError || nextPasswordError) {
      return
    }

    setValidationNotice(
      `Form validated for ${trimmedEmail}. Authentication service is not connected yet.`,
    )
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
          {/* Incorrect Credentials Banner */}
          {showCredentialsError ? (
            <div
              id="signin-credentials-error"
              role="alert"
              className="p-gutter-sm rounded-md bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container flex items-start gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                error
              </span>
              <span className="font-body text-body-sm">
                Incorrect institutional email or password. Please try again or reset your password.
              </span>
            </div>
          ) : null}

          {/* Honest client-side validation status notice (no mock authentication) */}
          {validationNotice ? (
            <div
              role="status"
              className="p-gutter-sm rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface flex items-start gap-gutter-sm"
            >
              <span
                className="material-symbols-outlined text-title-md text-light-primary dark:text-dark-primary shrink-0"
                aria-hidden="true"
              >
                info
              </span>
              <span className="font-body text-body-sm">{validationNotice}</span>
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
            className="w-full mt-gutter-xs inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary dark:focus-visible:ring-dark-primary focus-visible:ring-offset-2 transition-colors duration-state-change ease-state-change"
          >
            <span className="font-label text-label-lg">Sign In</span>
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
          <button
            type="button"
            onClick={handleTogglePreviewError}
            id="preview-signin-err-btn"
            className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            {isPreviewingError ? 'Clear error' : 'Preview error'}
          </button>
        </footer>
      </section>
    </AuthLayout>
  )
}
