function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function buildOtpEmailTemplate({
  fullName = 'Student',
  otpCode,
  expiryMinutes = 5,
  purpose = 'email_verification',
}) {
  const isPasswordReset = purpose === 'password_reset'
  const safeName = escapeHtml(fullName)
  const safeOtp = escapeHtml(otpCode)

  const title = isPasswordReset
    ? 'Reset your AccessHub password'
    : 'Verify your AccessHub institutional email'

  const subject = isPasswordReset
    ? 'AccessHub Password Reset Verification Code'
    : 'AccessHub Email Verification Code'

  const intro = isPasswordReset
    ? 'Use the 6-digit verification code below to continue resetting your AccessHub account password.'
    : 'Welcome to AccessHub. Enter the 6-digit verification code below to activate your student account.'

  const securityNote = isPasswordReset
    ? 'If you did not request a password reset, you can safely ignore this email. Your existing password remains unchanged.'
    : 'If you did not create an AccessHub account, you can safely ignore this message.'

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#F5F5F1;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#303A38;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background-color:#FFFFFF;border:1px solid #D8DDD8;border-radius:10px;overflow:hidden;">
      <tr>
        <td style="padding:24px 28px;border-bottom:1px solid #D8DDD8;background-color:#EFEFEA;">
          <span style="display:inline-block;font-size:18px;font-weight:700;color:#28423B;letter-spacing:-0.01em;">AccessHub</span>
          <span style="display:block;font-size:12px;color:#55615E;margin-top:2px;">Campus Academic Resource Exchange</span>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#303A38;">${title}</h1>
          <p style="margin:0 0 16px;font-size:15px;line-height:1.55;color:#55615E;">Hello ${safeName},</p>
          <p style="margin:0 0 22px;font-size:15px;line-height:1.55;color:#55615E;">${intro}</p>
          <div style="margin:0 0 22px;padding:18px;text-align:center;background-color:#E3ECE9;border:1px solid #D8DDD8;border-radius:8px;">
            <span style="display:block;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.08em;color:#28423B;margin-bottom:6px;">One-Time Verification Code</span>
            <span style="display:inline-block;font-family:'Courier New',Courier,monospace;font-size:30px;font-weight:700;letter-spacing:0.22em;color:#28423B;">${safeOtp}</span>
          </div>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.5;color:#303A38;">
            This code expires in <strong>${expiryMinutes} minutes</strong> and can be used only once.
          </p>
          <p style="margin:0;font-size:13px;line-height:1.5;color:#55615E;">${securityNote}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 28px;background-color:#F5F5F1;border-top:1px solid #D8DDD8;font-size:12px;color:#55615E;">
          AccessHub Campus Authentication Service &middot; Never share your verification code with anyone.
        </td>
      </tr>
    </table>
  </body>
</html>`

  const text = `${subject}

Hello ${fullName || 'Student'},

${intro}

Verification Code: ${otpCode}
Expires in: ${expiryMinutes} minutes (single use only)

${securityNote}
`

  return { subject, html, text }
}
