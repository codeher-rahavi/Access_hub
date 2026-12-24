import nodemailer from 'nodemailer'
import { buildOtpEmailTemplate } from '../utils/emailTemplates.js'
import { OTP_EXPIRY_MINUTES } from '../utils/otpUtils.js'

let customMailTransport = null

export function setMailTransportForTesting(transport) {
  if (process.env.NODE_ENV !== 'test') {
    throw new Error('Custom mail transport override is restricted to test mode.')
  }
  customMailTransport = transport
}

export function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || ''
  const port = Number(process.env.SMTP_PORT) || 587
  const secureEnv = String(process.env.SMTP_SECURE || '').trim().toLowerCase()
  const secure = secureEnv === 'true' || port === 465
  const user = process.env.SMTP_USER?.trim() || ''
  const pass = process.env.SMTP_PASS || ''
  const from = process.env.EMAIL_FROM?.trim() || user

  return {
    configured: Boolean(host && port && user && pass && from),
    host,
    port,
    secure,
    user,
    pass,
    from,
  }
}

function createSmtpTransport() {
  if (customMailTransport) {
    return {
      transporter: customMailTransport,
      from: process.env.EMAIL_FROM?.trim() || 'AccessHub <no-reply@bitsathy.ac.in>',
    }
  }

  const config = getSmtpConfig()
  if (!config.configured) {
    return null
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  })

  return {
    transporter,
    from: config.from,
  }
}

export async function sendOtpEmail({
  to,
  fullName,
  otpCode,
  purpose = 'email_verification',
  expiryMinutes = OTP_EXPIRY_MINUTES,
}) {
  const transportBundle = createSmtpTransport()

  if (!transportBundle) {
    return {
      sent: false,
      reason: 'SMTP_NOT_CONFIGURED',
      message:
        'Email delivery is not configured on the server yet. Please configure SMTP settings before requesting verification emails.',
    }
  }

  const { subject, html, text } = buildOtpEmailTemplate({
    fullName,
    otpCode,
    expiryMinutes,
    purpose,
  })

  try {
    const info = await transportBundle.transporter.sendMail({
      from: transportBundle.from,
      to,
      subject,
      text,
      html,
    })

    return {
      sent: true,
      messageId: info?.messageId || null,
      reason: null,
      message: 'Verification code sent.',
    }
  } catch (error) {
    console.error('[email-delivery] SMTP send failed:', error?.code || error?.message || 'unknown_error')
    return {
      sent: false,
      reason: 'SMTP_DELIVERY_FAILED',
      message:
        'We could not deliver the verification email right now. Please try resending in a moment.',
    }
  }
}
