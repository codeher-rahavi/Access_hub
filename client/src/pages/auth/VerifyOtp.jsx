import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { AuthLayout } from '../../components/layout/AuthLayout'

const INITIAL_DIGITS = ['', '', '', '', '', '']

export default function VerifyOtp() {
  const location = useLocation()
  const targetEmail =
    location.state?.email || 'jordan.cs23@bitsathy.ac.in'

  const [digits, setDigits] = useState(INITIAL_DIGITS)
  const [viewState, setViewState] = useState('pending') // 'pending' | 'success'
  const [otpError, setOtpError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [resendNotice, setResendNotice] = useState('')

  const inputRefs = useRef([])
  const submitTimerRef = useRef(null)

  useEffect(() => {
    document.title = 'AccessHub — Email OTP Verification'
    return () => {
      if (submitTimerRef.current) {
        clearTimeout(submitTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    if (resendCooldown <= 0) return undefined
    const interval = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [resendCooldown])

  const handleDigitChange = (index, rawValue) => {
    const cleaned = rawValue.replace(/[^0-9]/g, '').slice(0, 1)
    setDigits((prev) => {
      const next = [...prev]
      next[index] = cleaned
      return next
    })
    if (otpError) setOtpError('')

    if (cleaned && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleDigitKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handleDigitPaste = (event) => {
    const pasted = event.clipboardData
      ?.getData('text')
      ?.replace(/[^0-9]/g, '')
      .slice(0, 6)
    if (!pasted) return
    event.preventDefault()
    const padded = Array.from({ length: 6 }, (_, i) => pasted[i] || '')
    setDigits(padded)
    setOtpError('')
    const focusIndex = Math.min(pasted.length, 5)
    inputRefs.current[focusIndex]?.focus()
  }

  const handleVerifyOtp = (event) => {
    event.preventDefault()
    const code = digits.join('')
    if (code.length < 6 || code === '000000') {
      setOtpError(
        'Invalid or expired verification code. Enter any 6 digits (except 000000) for local preview.',
      )
      return
    }

    if (submitTimerRef.current) {
      clearTimeout(submitTimerRef.current)
    }
    setOtpError('')
    setIsSubmitting(true)
    submitTimerRef.current = setTimeout(() => {
      setIsSubmitting(false)
      setViewState('success')
    }, 350)
  }

  const handleResendOtp = () => {
    if (resendCooldown > 0) return
    setOtpError('')
    setResendCooldown(30)
    setResendNotice(
      'Local preview timer reset — no real OTP email is sent without backend mail configuration.',
    )
  }

  const handleTogglePreviewError = () => {
    setViewState('pending')
    setOtpError((prev) =>
      prev
        ? ''
        : 'Invalid or expired verification code. Enter the latest 6-digit code or request a new OTP.',
    )
  }

  const handleToggleSuccessPreview = () => {
    setOtpError('')
    setViewState((prev) => (prev === 'success' ? 'pending' : 'success'))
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
      footerNote="Local frontend preview only. Real 6-digit OTP verification requires backend email delivery."
    >
      <section
        aria-labelledby="otp-heading"
        className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
      >
        {viewState === 'pending' ? (
          <div className="flex flex-col gap-gutter-lg">
            <header className="flex flex-col gap-gutter-sm">
              <span className="w-11 h-11 rounded-md bg-light-surface-container dark:bg-dark-surface-container text-light-primary dark:text-dark-primary inline-flex items-center justify-center">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  mark_email_read
                </span>
              </span>
              <div className="flex flex-col gap-gutter-xs">
                <h1
                  id="otp-heading"
                  className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface text-balance"
                >
                  Verify institutional email
                </h1>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  Enter the 6-digit preview verification code for{' '}
                  <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface break-all">
                    {targetEmail}
                  </span>
                  .
                </p>
              </div>
            </header>

            <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Verification code
                </span>
                <div
                  className="grid grid-cols-6 gap-gutter-xs sm:gap-gutter-sm"
                  role="group"
                  aria-label="6-digit verification code"
                >
                  {digits.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        inputRefs.current[index] = el
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      placeholder="•"
                      aria-label={`Digit ${index + 1}`}
                      onChange={(e) => handleDigitChange(index, e.target.value)}
                      onKeyDown={(e) => handleDigitKeyDown(index, e)}
                      onPaste={handleDigitPaste}
                      className={`h-11 sm:h-12 w-full text-center rounded border bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest font-mono text-title-lg text-light-on-surface dark:text-dark-on-surface tabular-nums focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary ${
                        otpError
                          ? 'border-light-error dark:border-dark-error'
                          : 'border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {otpError ? (
                <AlertBanner tone="error" message={otpError} />
              ) : null}

              {resendNotice ? (
                <AlertBanner
                  tone="info"
                  message={resendNotice}
                  onDismiss={() => setResendNotice('')}
                />
              ) : null}

              <Button
                variant="primary"
                size="lg"
                type="submit"
                fullWidth
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Verifying Preview...' : 'Verify Email'}
              </Button>
            </form>

            {/* Resend OTP & Back to Sign Up */}
            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-sm">
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {resendCooldown > 0
                    ? `Resend available in ${resendCooldown}s`
                    : "Didn't receive the code?"}
                </span>
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendCooldown > 0}
                  className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline disabled:opacity-50 disabled:no-underline"
                >
                  {resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend OTP'}
                </button>
              </div>
              <Link
                to="/sign-up"
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:underline self-start"
              >
                ← Back to Sign Up
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center text-center gap-gutter-md py-gutter-sm">
            <span className="w-12 h-12 rounded-full bg-success-container text-on-success-container inline-flex items-center justify-center">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                check_circle
              </span>
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <h1
                id="otp-heading"
                className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
              >
                Email Verification Preview Complete
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                Local preview validated for{' '}
                <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                  bitsathy.ac.in
                </span>
                . Connect backend authentication to activate real student accounts.
              </p>
            </div>
            <div className="w-full flex flex-col gap-gutter-sm">
              <Link
                to="/sign-in"
                className="w-full inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-lg transition-colors duration-state-change ease-state-change"
              >
                Continue to Sign In
              </Link>
              <Link
                to="/discover"
                className="w-full inline-flex items-center justify-center px-gutter-md py-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-low font-label text-label-md transition-colors duration-state-change ease-state-change"
              >
                Preview Catalog
              </Link>
            </div>
          </div>
        )}

        {/* State Preview Toggle for Review */}
        <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Preview state
          </span>
          <div className="flex items-center gap-gutter-md">
            <button
              type="button"
              onClick={handleTogglePreviewError}
              className="font-label text-label-md text-light-error dark:text-dark-error hover:underline"
            >
              Invalid / expired OTP
            </button>
            <button
              type="button"
              onClick={handleToggleSuccessPreview}
              className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline"
            >
              {viewState === 'success' ? 'Show OTP input state' : 'Show success state'}
            </button>
          </div>
        </div>
      </section>
    </AuthLayout>
  )
}
