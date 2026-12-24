import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import mongoose from 'mongoose'
import app from '../src/app.js'
import { connectDB } from '../src/config/db.js'
import EmailOtp from '../src/models/EmailOtp.js'
import RefreshSession from '../src/models/RefreshSession.js'
import User from '../src/models/User.js'
import { setMailTransportForTesting } from '../src/services/emailService.js'
import { hashPassword } from '../src/utils/passwordUtils.js'
import { getRefreshCookieName } from '../src/utils/tokenUtils.js'

const RUN_ID = `t${Date.now().toString().slice(-6)}`
const STUDENT_EMAIL = `authstudent${RUN_ID}.cs23@bitsathy.ac.in`
const PARTIAL_EMAIL = `partial${RUN_ID}.cs23@bitsathy.ac.in`
const SUSPENDED_EMAIL = `suspended${RUN_ID}.cs23@bitsathy.ac.in`
const MANAGER_EMAIL = `manager${RUN_ID}@bitsathy.ac.in`

const CREATED_EMAILS = [
  STUDENT_EMAIL,
  PARTIAL_EMAIL,
  SUSPENDED_EMAIL,
  MANAGER_EMAIL,
]

let server
let baseUrl
const sentEmails = []

const workingTransport = {
  async sendMail(mailOptions) {
    sentEmails.push(mailOptions)
    return { messageId: `<test-${sentEmails.length}@accesshub.local>` }
  },
}

const failingTransport = {
  async sendMail() {
    throw new Error('Simulated SMTP connection failure')
  },
}

function extractOtpFromMail(mail) {
  const match = String(mail?.text || '').match(/Verification Code:\s*(\d{6})/)
  return match ? match[1] : null
}

function extractCookieHeader(setCookieHeaders) {
  if (!Array.isArray(setCookieHeaders)) return ''
  return setCookieHeaders
    .map((entry) => entry.split(';')[0])
    .filter(Boolean)
    .join('; ')
}

function getCookieValue(setCookieHeaders, name) {
  if (!Array.isArray(setCookieHeaders)) return null
  const match = setCookieHeaders.find((c) => c.startsWith(`${name}=`))
  if (!match) return null
  return match.split(';')[0].slice(name.length + 1)
}

async function api(path, { method = 'POST', body, headers = {}, cookie } = {}) {
  const reqHeaders = {
    'X-Requested-With': 'AccessHub',
    ...headers,
  }
  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json'
  }
  if (cookie) {
    reqHeaders.Cookie = cookie
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const text = await res.text()
  const json = text ? JSON.parse(text) : null
  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : []

  return {
    status: res.status,
    json,
    setCookies,
    cookieHeader: extractCookieHeader(setCookies),
  }
}

before(async () => {
  assert.equal(
    process.env.NODE_ENV,
    'test',
    'Integration tests must run with NODE_ENV=test',
  )
  await connectDB()
  assert.equal(
    mongoose.connection.name,
    'AccessHub_Test',
    'Integration tests must target AccessHub_Test only',
  )

  await new Promise((resolve) => {
    server = http.createServer(app)
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      baseUrl = `http://127.0.0.1:${addr.port}`
      resolve()
    })
  })
})

after(async () => {
  setMailTransportForTesting(null)
  if (mongoose.connection.readyState === 1) {
    const createdUsers = await User.find({ email: { $in: CREATED_EMAILS } })
      .select('_id')
      .lean()
    const userIds = createdUsers.map((u) => u._id)

    if (userIds.length > 0) {
      await RefreshSession.deleteMany({ userId: { $in: userIds } })
      await EmailOtp.deleteMany({ userId: { $in: userIds } })
      await User.deleteMany({ _id: { $in: userIds } })
    }
  }

  if (server) {
    await new Promise((resolve) => server.close(resolve))
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close()
  }
})

describe('AccessHub Authentication & Authorization Integration Suite', () => {
  test('Registration: validation failures, public role injection, and valid student creation + OTP delivery', async () => {
    setMailTransportForTesting(workingTransport)

    // Invalid email format
    const badEmailRes = await api('/api/auth/register', {
      body: {
        fullName: 'Bad Email Student',
        email: 'managerstyle@bitsathy.ac.in',
        department: 'Computer Science',
        academicYear: '3rd Year',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
      },
    })
    assert.equal(badEmailRes.status, 400)
    assert.ok(badEmailRes.json.errors.email)

    // Password mismatch
    const mismatchRes = await api('/api/auth/register', {
      body: {
        fullName: 'Mismatch Student',
        email: STUDENT_EMAIL,
        department: 'Computer Science',
        academicYear: '3rd Year',
        password: 'StrongPassword123!',
        confirmPassword: 'DifferentPassword123!',
      },
    })
    assert.equal(mismatchRes.status, 400)
    assert.ok(mismatchRes.json.errors.confirmPassword)

    // Short password
    const shortPwRes = await api('/api/auth/register', {
      body: {
        fullName: 'Short PW Student',
        email: STUDENT_EMAIL,
        department: 'Computer Science',
        academicYear: '3rd Year',
        password: 'short',
        confirmPassword: 'short',
      },
    })
    assert.equal(shortPwRes.status, 400)
    assert.ok(shortPwRes.json.errors.password)

    // Unexpected role injection
    const roleInjectRes = await api('/api/auth/register', {
      body: {
        fullName: 'Role Injection',
        email: STUDENT_EMAIL,
        department: 'Computer Science',
        academicYear: '3rd Year',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
        role: 'manager',
      },
    })
    assert.equal(roleInjectRes.status, 400)
    assert.ok(roleInjectRes.json.errors.role)

    // Valid student registration
    const countBefore = sentEmails.length
    const okRes = await api('/api/auth/register', {
      body: {
        fullName: 'Integration Student',
        email: STUDENT_EMAIL,
        department: 'Computer Science',
        academicYear: '3rd Year',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
      },
    })
    assert.equal(okRes.status, 201)
    assert.equal(okRes.json.success, true)
    assert.equal(okRes.json.otpSent, true)
    assert.equal(okRes.json.user.role, 'student')
    assert.equal(okRes.json.user.isVerified, false)
    assert.equal('passwordHash' in okRes.json.user, false)
    assert.equal(sentEmails.length, countBefore + 1)

    const otpDoc = await EmailOtp.findOne({
      email: STUDENT_EMAIL,
      purpose: 'email_verification',
      consumedAt: null,
    })
      .select('+otpHash')
      .lean()
    assert.ok(otpDoc)
    const sentOtp = extractOtpFromMail(sentEmails.at(-1))
    assert.match(sentOtp, /^\d{6}$/)
    assert.notEqual(otpDoc.otpHash, sentOtp)

    // Duplicate email rejected cleanly
    const dupRes = await api('/api/auth/register', {
      body: {
        fullName: 'Integration Student',
        email: STUDENT_EMAIL,
        department: 'Computer Science',
        academicYear: '3rd Year',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
      },
    })
    assert.equal(dupRes.status, 409)
  })

  test('Partial registration email delivery failure + safe resend recovery without duplicate accounts', async () => {
    setMailTransportForTesting(failingTransport)

    const partialRes = await api('/api/auth/register', {
      body: {
        fullName: 'Partial Delivery Student',
        email: PARTIAL_EMAIL,
        department: 'Engineering',
        academicYear: '2nd Year',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
      },
    })
    assert.equal(partialRes.status, 201)
    assert.equal(partialRes.json.otpSent, false)
    assert.equal(partialRes.json.requiresOtpResend, true)

    // Retrying /register must NOT create duplicate student accounts
    const retryDup = await api('/api/auth/register', {
      body: {
        fullName: 'Partial Delivery Student',
        email: PARTIAL_EMAIL,
        department: 'Engineering',
        academicYear: '2nd Year',
        password: 'StrongPassword123!',
        confirmPassword: 'StrongPassword123!',
      },
    })
    assert.equal(retryDup.status, 409)
    assert.equal(await User.countDocuments({ email: PARTIAL_EMAIL }), 1)

    // /send-otp while SMTP failing returns 503 honestly
    const sendFailRes = await api('/api/auth/send-otp', {
      body: { email: PARTIAL_EMAIL },
    })
    assert.equal(sendFailRes.status, 503)

    // Once SMTP recovers, /send-otp delivers OTP cleanly
    setMailTransportForTesting(workingTransport)
    const sendOkRes = await api('/api/auth/send-otp', {
      body: { email: PARTIAL_EMAIL },
    })
    assert.equal(sendOkRes.status, 200)
    assert.equal(sendOkRes.json.otpSent, true)

    // Cooldown enforced immediately afterward
    const cooldownRes = await api('/api/auth/send-otp', {
      body: { email: PARTIAL_EMAIL },
    })
    assert.equal(cooldownRes.status, 429)
    assert.equal(cooldownRes.json.code, 'RESEND_COOLDOWN')
  })

  test('OTP verification: unverified login rejected, wrong OTP, previous invalidation, expired, attempt lock, valid, reuse rejected', async () => {
    setMailTransportForTesting(workingTransport)

    // Unverified login rejected even with right password
    const unverifiedLogin = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'StrongPassword123!' },
    })
    assert.equal(unverifiedLogin.status, 403)
    assert.equal(unverifiedLogin.json.code, 'EMAIL_NOT_VERIFIED')

    const originalOtp = extractOtpFromMail(
      sentEmails.find((m) => m.to === STUDENT_EMAIL),
    )

    // Incorrect OTP increments attempts
    const wrongOtpCode = originalOtp === '111111' ? '222222' : '111111'
    const wrongRes = await api('/api/auth/verify-otp', {
      body: { email: STUDENT_EMAIL, otp: wrongOtpCode },
    })
    assert.equal(wrongRes.status, 400)
    assert.equal(wrongRes.json.code, 'INVALID_OTP')

    // Too many failed attempts locks active OTP (4 more wrong attempts -> total 5)
    let lockedRes
    for (let i = 0; i < 4; i += 1) {
      lockedRes = await api('/api/auth/verify-otp', {
        body: { email: STUDENT_EMAIL, otp: wrongOtpCode },
      })
    }
    assert.equal(lockedRes.status, 429)
    assert.equal(lockedRes.json.code, 'TOO_MANY_ATTEMPTS')

    // Bypass cooldown timestamp in test DB to issue replacement OTP
    await EmailOtp.updateMany(
      { email: STUDENT_EMAIL, purpose: 'email_verification' },
      { $set: { lastSentAt: new Date(Date.now() - 120_000) } },
    )
    const resendRes = await api('/api/auth/send-otp', {
      body: { email: STUDENT_EMAIL },
    })
    assert.equal(resendRes.status, 200)
    const secondOtp = extractOtpFromMail(sentEmails.at(-1))

    // Backdate and issue third OTP to confirm second OTP is invalidated
    await EmailOtp.updateMany(
      { email: STUDENT_EMAIL, purpose: 'email_verification' },
      { $set: { lastSentAt: new Date(Date.now() - 120_000) } },
    )
    const resendRes2 = await api('/api/auth/send-otp', {
      body: { email: STUDENT_EMAIL },
    })
    assert.equal(resendRes2.status, 200)
    const thirdOtp = extractOtpFromMail(sentEmails.at(-1))

    const staleOtpRes = await api('/api/auth/verify-otp', {
      body: { email: STUDENT_EMAIL, otp: secondOtp },
    })
    assert.equal(staleOtpRes.status, 400)

    // Test application-level expiry check
    await EmailOtp.updateMany(
      { email: STUDENT_EMAIL, purpose: 'email_verification', consumedAt: null },
      { $set: { expiresAt: new Date(Date.now() - 5000) } },
    )
    const expiredRes = await api('/api/auth/verify-otp', {
      body: { email: STUDENT_EMAIL, otp: thirdOtp },
    })
    assert.equal(expiredRes.status, 400)
    assert.equal(expiredRes.json.code, 'OTP_EXPIRED')

    // Request fresh OTP and verify successfully
    const freshSend = await api('/api/auth/send-otp', {
      body: { email: STUDENT_EMAIL },
    })
    assert.equal(freshSend.status, 200)
    const validOtp = extractOtpFromMail(sentEmails.at(-1))

    const verifyOk = await api('/api/auth/verify-otp', {
      body: { email: STUDENT_EMAIL, otp: validOtp },
    })
    assert.equal(verifyOk.status, 200)
    assert.equal(verifyOk.json.success, true)
    // Must not auto-login
    assert.equal(verifyOk.setCookies.length, 0)

    // Reused OTP rejected
    const reuseOtp = await api('/api/auth/verify-otp', {
      body: { email: STUDENT_EMAIL, otp: validOtp },
    })
    assert.equal(reuseOtp.status, 400)
  })

  test('Login, standing enforcement, refresh rotation, reuse detection, logout, and RBAC', async () => {
    // Unknown email & incorrect password return uniform 401
    const unknownLogin = await api('/api/auth/login', {
      body: { email: 'doesnotexist.cs23@bitsathy.ac.in', password: 'WrongPassword1!' },
    })
    assert.equal(unknownLogin.status, 401)

    const wrongPwLogin = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'WrongPassword1!' },
    })
    assert.equal(wrongPwLogin.status, 401)
    assert.equal(wrongPwLogin.json.message, unknownLogin.json.message)

    // Suspended student rejected
    await User.create({
      fullName: 'Suspended Student',
      email: SUSPENDED_EMAIL,
      passwordHash: await hashPassword('StrongPassword123!'),
      role: 'student',
      isVerified: true,
      standing: 'Suspended',
      department: 'Computer Science',
      academicYear: '4th Year',
    })
    const suspendedLogin = await api('/api/auth/login', {
      body: { email: SUSPENDED_EMAIL, password: 'StrongPassword123!' },
    })
    assert.equal(suspendedLogin.status, 403)
    assert.equal(suspendedLogin.json.code, 'ACCOUNT_SUSPENDED')

    // Valid active student login
    const loginRes = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'StrongPassword123!' },
    })
    assert.equal(loginRes.status, 200)
    assert.ok(loginRes.json.accessToken)
    assert.equal(loginRes.json.user.role, 'student')
    assert.equal('passwordHash' in loginRes.json.user, false)
    const firstRt = getCookieValue(loginRes.setCookies, getRefreshCookieName())
    assert.ok(firstRt)

    // Unauthenticated /me rejected
    const unauthMe = await api('/api/auth/me', { method: 'GET' })
    assert.equal(unauthMe.status, 401)

    // Authenticated student /me succeeds
    const studentMe = await api('/api/auth/me', {
      method: 'GET',
      headers: { Authorization: `Bearer ${loginRes.json.accessToken}` },
    })
    assert.equal(studentMe.status, 200)
    assert.equal(studentMe.json.user.email, STUDENT_EMAIL)

    // Student blocked from manager route
    const studentOnManager = await api('/api/auth/manager-check', {
      method: 'GET',
      headers: { Authorization: `Bearer ${loginRes.json.accessToken}` },
    })
    assert.equal(studentOnManager.status, 403)

    // Provisioned manager passes manager route
    await User.create({
      fullName: 'Campus Manager',
      email: MANAGER_EMAIL,
      passwordHash: await hashPassword('ManagerPass123!'),
      role: 'manager',
      isVerified: true,
      standing: 'Active',
    })
    const mgrLogin = await api('/api/auth/login', {
      body: { email: MANAGER_EMAIL, password: 'ManagerPass123!' },
    })
    assert.equal(mgrLogin.status, 200)
    const mgrCheck = await api('/api/auth/manager-check', {
      method: 'GET',
      headers: { Authorization: `Bearer ${mgrLogin.json.accessToken}` },
    })
    assert.equal(mgrCheck.status, 200)
    assert.equal(mgrCheck.json.role, 'manager')

    // Refresh token rotation
    const refresh1 = await api('/api/auth/refresh', {
      cookie: loginRes.cookieHeader,
    })
    assert.equal(refresh1.status, 200)
    const secondRt = getCookieValue(refresh1.setCookies, getRefreshCookieName())
    assert.ok(secondRt)
    assert.notEqual(secondRt, firstRt)

    // Reuse of old refresh token (firstRt) triggers full revocation
    const reuseRes = await api('/api/auth/refresh', {
      cookie: loginRes.cookieHeader,
    })
    assert.equal(reuseRes.status, 401)
    assert.equal(reuseRes.json.code, 'REFRESH_TOKEN_REUSED')

    // Previously rotated secondRt should now ALSO be revoked due to reuse detection
    const afterReuseSecond = await api('/api/auth/refresh', {
      cookie: refresh1.cookieHeader,
    })
    assert.equal(afterReuseSecond.status, 401)

    // Fresh login -> expired session -> logout flow
    const login2 = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'StrongPassword123!' },
    })
    assert.equal(login2.status, 200)

    const logoutRes = await api('/api/auth/logout', {
      cookie: login2.cookieHeader,
    })
    assert.equal(logoutRes.status, 200)
    const afterLogout = await api('/api/auth/refresh', {
      cookie: login2.cookieHeader,
    })
    assert.equal(afterLogout.status, 401)

    // Expired refresh session
    const login3 = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'StrongPassword123!' },
    })
    await RefreshSession.updateMany(
      { userId: login3.json.user._id, revokedAt: null },
      { $set: { expiresAt: new Date(Date.now() - 10_000) } },
    )
    const expiredRefresh = await api('/api/auth/refresh', {
      cookie: login3.cookieHeader,
    })
    assert.equal(expiredRefresh.status, 401)
    assert.equal(expiredRefresh.json.code, 'REFRESH_SESSION_EXPIRED')
  })

  test('Forgot password & reset password: purpose isolation, session/tokenVersion invalidation', async () => {
    setMailTransportForTesting(workingTransport)

    // Unverified account receives a password_reset OTP? Only verified accounts reset passwords;
    // Also verify a password_reset OTP CANNOT verify an unverified email.
    const forgotRes = await api('/api/auth/forgot-password', {
      body: { email: STUDENT_EMAIL },
    })
    assert.equal(forgotRes.status, 200)
    const resetOtp = extractOtpFromMail(sentEmails.at(-1))
    assert.match(resetOtp, /^\d{6}$/)

    // Try using password_reset OTP against /verify-otp on an account -> must reject
    const crossPurposeRes = await api('/api/auth/verify-otp', {
      body: { email: PARTIAL_EMAIL, otp: resetOtp },
    })
    assert.equal(crossPurposeRes.status, 400)

    // Active login before reset
    const preResetLogin = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'StrongPassword123!' },
    })
    assert.equal(preResetLogin.status, 200)

    // Verify reset OTP step
    const verifyReset = await api('/api/auth/verify-reset-otp', {
      body: { email: STUDENT_EMAIL, otp: resetOtp },
    })
    assert.equal(verifyReset.status, 200)

    // Reset password
    const resetRes = await api('/api/auth/reset-password', {
      body: {
        email: STUDENT_EMAIL,
        otp: resetOtp,
        newPassword: 'UpdatedPassword456!',
        confirmPassword: 'UpdatedPassword456!',
      },
    })
    assert.equal(resetRes.status, 200)

    // Previous access token invalidated by tokenVersion increment
    const staleMe = await api('/api/auth/me', {
      method: 'GET',
      headers: { Authorization: `Bearer ${preResetLogin.json.accessToken}` },
    })
    assert.equal(staleMe.status, 401)

    // Previous refresh session revoked
    const staleRefresh = await api('/api/auth/refresh', {
      cookie: preResetLogin.cookieHeader,
    })
    assert.equal(staleRefresh.status, 401)

    // Old password rejected, new password works
    const oldPwLogin = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'StrongPassword123!' },
    })
    assert.equal(oldPwLogin.status, 401)

    const newPwLogin = await api('/api/auth/login', {
      body: { email: STUDENT_EMAIL, password: 'UpdatedPassword456!' },
    })
    assert.equal(newPwLogin.status, 200)
  })
})
