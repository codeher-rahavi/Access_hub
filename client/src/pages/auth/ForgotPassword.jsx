import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PasswordField } from '../../components/auth/PasswordField'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useToast } from '../../routes/hooks/useToast'
import {
  requestPasswordReset,
  resetAccountPassword,
  verifyPasswordResetOtp,
} from '../../routes/services/authService'
import {
  GENERAL_INSTITUTIONAL_EMAIL_FORMAT,
  isAnyInstitutionalEmail,
} from '../../routes/services/authValidation'

const RESET_STEPS = [
  { id: 1, label: '1. Email' },
  { id: 2, label: '2. Verify OTP' },
  { id: 3, label: '3. Password' },
]

export default function ForgotPassword() {
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [step, setStep] = useState(1)
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState('')

  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', ''])
  const [otpError, setOtpError] = useState('')
  const [resendCooldown, setResendCooldown] = useState(0)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [resetComplete, setResetComplete] = useState(false)

  const otpInputRefs = useRef([])
  const normalizedEmail = email.trim().toLowerCase()

  useEffect(() => {
    document.title = 'AccessHub — Forgot Password'
  }, [])

  useEffect(() => {
    if (resendCooldown <= 0) return undefined
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [resendCooldown])

  const handleStep1Submit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    if (!normalizedEmail || !isAnyInstitutionalEmail(normalizedEmail)) {
      setEmailError(
        `Please enter your institutional email (${GENERAL_INSTITUTIONAL_EMAIL_FORMAT}).`,
      )
      return
    }

    setEmailError('')
    setIsSubmitting(true)
    try {
      const result = await requestPasswordReset({ email: normalizedEmail })
      if (result.ok) {
        setResendCooldown(result.retryAfterSeconds || 60)
        showToast(result.message, { tone: 'success' })
        setStep(2)
        return
      }

      if (result.status === 429 && result.retryAfterSeconds > 0) {
        setResendCooldown(result.retryAfterSeconds)
      }
      setEmailError(result.message)
      showToast(result.message, { tone: 'error' })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleResendResetCode = async () => {
    if (resendCooldown > 0 || isResending) return
    setIsResending(true)
    setOtpError('')
    try {
      const result = await requestPasswordReset({ email: normalizedEmail })
      if (result.ok) {
        setResendCooldown(result.retryAfterSeconds || 60)
        setOtpDigits(['', '', '', '', '', ''])
        showToast('If eligible, a new password reset code has been sent.', {
          tone: 'success',
        })
        otpInputRefs.current[0]?.focus()
        return
      }
      if (result.status === 429 && result.retryAfterSeconds > 0) {
        setResendCooldown(result.retryAfterSeconds)
      }
      setOtpError(result.message)
    } finally {
      setIsResending(false)
    }
  }

  const handleOtpChange = (index, rawVal) => {
    const cleaned = rawVal.replace(/[^0-9]/g, '').slice(0, 1)
    setOtpDigits((prev) => {
      const next = [...prev]
      next[index] = cleaned
      return next
    })
    if (otpError) setOtpError('')
    if (cleaned && index < 5) {
      otpInputRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputRefs.current[index - 1]?.focus()
    }
  }

  const handleOtpPaste = (event) => {
    const pasted = event.clipboardData
      ?.getData('text')
      ?.replace(/[^0-9]/g, '')
      .slice(0, 6)
    if (!pasted) return
    event.preventDefault()
    setOtpDigits(Array.from({ length: 6 }, (_, i) => pasted[i] || ''))
    setOtpError('')
  }

  const handleStep2Submit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    const code = otpDigits.join('')
    if (code.length < 6) {
      setOtpError('Please enter all 6 digits of your password reset code.')
      return
    }

    setOtpError('')
    setIsSubmitting(true)
    try {
      const result = await verifyPasswordResetOtp({
        email: normalizedEmail,
        otp: code,
      })
      if (result.ok) {
        setStep(3)
        return
      }
      setOtpError(result.message)
      if (result.networkError) {
        showToast(result.message, { tone: 'error' })
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleStep3Submit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.')
      return
    }
    if (newPassword.length > 128) {
      setPasswordError('New password must be 128 characters or fewer.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match. Please re-enter both fields.')
      return
    }

    setPasswordError('')
    setIsSubmitting(true)
    try {
      const result = await resetAccountPassword({
        email: normalizedEmail,
        otp: otpDigits.join(''),
        newPassword,
        confirmPassword,
      })

      if (result.ok) {
        setResetComplete(true)
        showToast('Password updated successfully! Please sign in.', {
          tone: 'success',
        })
        navigate('/sign-in', {
          replace: true,
          state: { verifiedEmail: normalizedEmail },
        })
        return
      }

      setPasswordError(result.message)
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
      Back to Sign In
    </Link>
  )

  return (
    <AuthLayout
      headerAction={headerAction}
      footerNote="Reset verification codes expire after 5 minutes. Updating your password signs out all active sessions."
    >
      <section
        aria-labelledby="forgot-heading"
        className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
      >
        {/* 3-Step Indicator */}
        <nav aria-label="Password reset steps" className="grid grid-cols-3 gap-gutter-xs">
          {RESET_STEPS.map((item) => {
            const isCurrent = step === item.id
            const canJumpBack = item.id < step && !resetComplete
            return (
              <button
                key={item.id}
                type="button"
                disabled={!canJumpBack && !isCurrent}
                onClick={() => {
                  if (canJumpBack) {
                    setStep(item.id)
                  }
                }}
                className={`py-gutter-xs px-gutter-xs sm:px-gutter-sm rounded font-label text-label-sm tabular-nums text-center whitespace-nowrap transition-colors duration-state-change ease-state-change ${
                  isCurrent
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant disabled:opacity-70'
                }`}
              >
                {item.label}
              </button>
            )
          })}
        </nav>

        {/* Step 1: Institutional Email Input */}
        {step === 1 ? (
          <div className="flex flex-col gap-gutter-lg">
            <header className="flex flex-col gap-gutter-xs">
              <h1
                id="forgot-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance"
              >
                Reset your password
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Enter your verified institutional email address to receive a 6-digit password reset code.
              </p>
            </header>

            <form onSubmit={handleStep1Submit} noValidate className="flex flex-col gap-gutter-md">
              <label htmlFor="forgot-email" className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Institutional email
                </span>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (emailError) setEmailError('')
                  }}
                  placeholder="studentname.cs23@bitsathy.ac.in"
                  autoComplete="email"
                  aria-invalid={Boolean(emailError)}
                  className={`w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary ${
                    emailError
                      ? 'border-light-error dark:border-dark-error'
                      : 'border-light-outline-variant dark:border-dark-outline-variant'
                  }`}
                />
                {emailError ? (
                  <span role="alert" className="font-body text-body-sm text-light-error dark:text-dark-error">
                    {emailError}
                  </span>
                ) : null}
              </label>

              <Button
                variant="primary"
                size="lg"
                type="submit"
                fullWidth
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Sending Reset Code...' : 'Send Verification Code'}
              </Button>
            </form>
          </div>
        ) : null}

        {/* Step 2: OTP Verification */}
        {step === 2 ? (
          <div className="flex flex-col gap-gutter-lg">
            <header className="flex flex-col gap-gutter-xs">
              <h1
                id="forgot-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance"
              >
                Verify reset code
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Enter the 6-digit password reset code sent to{' '}
                <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface break-all">
                  {normalizedEmail}
                </span>
                .
              </p>
            </header>

            <form onSubmit={handleStep2Submit} noValidate className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Verification code
                </span>
                <div
                  className="grid grid-cols-6 gap-gutter-xs sm:gap-gutter-sm"
                  role="group"
                  aria-label="6-digit reset code"
                >
                  {otpDigits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpInputRefs.current[index] = el
                      }}
                      type="text"
                      inputMode="numeric"
                      autoComplete={index === 0 ? 'one-time-code' : 'off'}
                      maxLength={1}
                      value={digit}
                      placeholder="•"
                      aria-label={`Reset code digit ${index + 1}`}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      onPaste={handleOtpPaste}
                      className={`h-11 sm:h-12 w-full text-center rounded border bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary ${
                        otpError
                          ? 'border-light-error dark:border-dark-error'
                          : 'border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {otpError ? <AlertBanner tone="error" message={otpError} /> : null}

              <Button
                variant="primary"
                size="lg"
                type="submit"
                fullWidth
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Verifying Code...' : 'Verify Code'}
              </Button>
            </form>

            <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {resendCooldown > 0
                  ? `Resend available in ${resendCooldown}s`
                  : "Didn't receive the code?"}
              </span>
              <button
                type="button"
                onClick={handleResendResetCode}
                disabled={resendCooldown > 0 || isResending}
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline disabled:opacity-50 disabled:no-underline"
              >
                {isResending
                  ? 'Sending...'
                  : resendCooldown > 0
                    ? `Resend (${resendCooldown}s)`
                    : 'Resend Code'}
              </button>
            </div>
          </div>
        ) : null}

        {/* Step 3: New Password & Confirmation */}
        {step === 3 ? (
          <div className="flex flex-col gap-gutter-lg">
            <header className="flex flex-col gap-gutter-xs">
              <h1
                id="forgot-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance"
              >
                Set new password
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Choose a strong password for your institutional AccessHub account.
              </p>
            </header>

            {resetComplete ? (
              <div className="flex flex-col gap-gutter-md">
                <AlertBanner
                  tone="success"
                  title="Password updated"
                  message="Your password has been updated and previous sessions were signed out."
                />
                <Link
                  to="/sign-in"
                  className="w-full inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-lg transition-colors duration-state-change ease-state-change"
                >
                  Return to Sign In
                </Link>
              </div>
            ) : (
              <form onSubmit={handleStep3Submit} noValidate className="flex flex-col gap-gutter-md">
                <PasswordField
                  id="reset-new-password"
                  label="New password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (passwordError) setPasswordError('')
                  }}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />

                <PasswordField
                  id="reset-confirm-password"
                  label="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (passwordError) setPasswordError('')
                  }}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  hasError={Boolean(passwordError)}
                  errorMessage={passwordError}
                  errorId="forgot-password-error"
                />

                <Button
                  variant="primary"
                  size="lg"
                  type="submit"
                  fullWidth
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Updating Password...' : 'Update Password'}
                </Button>
              </form>
            )}
          </div>
        ) : null}
      </section>
    </AuthLayout>
  )
}
