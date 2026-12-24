import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertBanner } from '../../components/common/AlertBanner'
import { Button } from '../../components/common/Button'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useToast } from '../../routes/hooks/useToast'
import {
  sendVerificationOtp,
  verifyEmailOtp,
} from '../../routes/services/authService'
import {
  GENERAL_INSTITUTIONAL_EMAIL_FORMAT,
  isAnyInstitutionalEmail,
} from '../../routes/services/authValidation'

const INITIAL_DIGITS = ['', '', '', '', '', '']

export default function VerifyOtp() {
  const location = useLocation()
  const navigate = useNavigate()
  const { showToast } = useToast()

  const passedEmail = location.state?.email || ''
  const [emailInput, setEmailInput] = useState(passedEmail)
  const [digits, setDigits] = useState(INITIAL_DIGITS)
  const [otpError, setOtpError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isResending, setIsResending] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(passedEmail ? 60 : 0)
  const [resendNotice, setResendNotice] = useState('')

  const inputRefs = useRef([])
  const activeEmail = (passedEmail || emailInput).trim().toLowerCase()

  useEffect(() => {
    document.title = 'AccessHub — Email OTP Verification'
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

  const handleVerifyOtp = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    if (!activeEmail || !isAnyInstitutionalEmail(activeEmail)) {
      setOtpError(
        `Please provide your institutional email (${GENERAL_INSTITUTIONAL_EMAIL_FORMAT}).`,
      )
      return
    }

    const code = digits.join('')
    if (code.length < 6) {
      setOtpError('Please enter all 6 digits of your verification code.')
      return
    }

    setOtpError('')
    setIsSubmitting(true)
    try {
      const result = await verifyEmailOtp({ email: activeEmail, otp: code })
      if (result.ok) {
        showToast('Email verified successfully! You can now sign in.', {
          tone: 'success',
        })
        navigate('/sign-in', {
          replace: true,
          state: { verifiedEmail: activeEmail },
        })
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

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || isResending) return

    if (!activeEmail || !isAnyInstitutionalEmail(activeEmail)) {
      setOtpError(
        `Please enter your institutional email (${GENERAL_INSTITUTIONAL_EMAIL_FORMAT}) before requesting a code.`,
      )
      return
    }

    setOtpError('')
    setResendNotice('')
    setIsResending(true)
    try {
      const result = await sendVerificationOtp({ email: activeEmail })
      if (result.ok) {
        setResendCooldown(result.retryAfterSeconds || 60)
        setDigits(INITIAL_DIGITS)
        setResendNotice(result.message)
        showToast('Verification code sent to your institutional email.', {
          tone: 'success',
        })
        inputRefs.current[0]?.focus()
        return
      }

      if (result.status === 429 && result.retryAfterSeconds > 0) {
        setResendCooldown(result.retryAfterSeconds)
      }
      setOtpError(result.message)
      showToast(result.message, { tone: 'error' })
    } finally {
      setIsResending(false)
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
      footerNote="Verification codes expire after 5 minutes. Never share your OTP with anyone."
    >
      <section
        aria-labelledby="otp-heading"
        className="max-w-md w-full bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant rounded-lg p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg"
      >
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
                {passedEmail ? (
                  <>
                    Enter the 6-digit verification code sent to{' '}
                    <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface break-all">
                      {passedEmail}
                    </span>
                    . This code expires in 5 minutes.
                  </>
                ) : (
                  'Enter your institutional email and the 6-digit verification code sent to your inbox. Codes expire in 5 minutes.'
                )}
              </p>
            </div>
          </header>

          <form onSubmit={handleVerifyOtp} noValidate className="flex flex-col gap-gutter-md">
            {!passedEmail ? (
              <label htmlFor="otp-email" className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Institutional email
                </span>
                <input
                  id="otp-email"
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value)
                    if (otpError) setOtpError('')
                  }}
                  placeholder="studentname.cs23@bitsathy.ac.in"
                  autoComplete="email"
                  className="w-full rounded bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest border-light-outline-variant dark:border-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </label>
            ) : null}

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
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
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

            {otpError ? <AlertBanner tone="error" message={otpError} /> : null}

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
              {isSubmitting ? 'Verifying Code...' : 'Verify Email'}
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
                disabled={resendCooldown > 0 || isResending}
                className="font-label text-label-md text-light-primary dark:text-dark-primary hover:underline disabled:opacity-50 disabled:no-underline"
              >
                {isResending
                  ? 'Sending...'
                  : resendCooldown > 0
                    ? `Resend (${resendCooldown}s)`
                    : 'Resend OTP'}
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
      </section>
    </AuthLayout>
  )
}
