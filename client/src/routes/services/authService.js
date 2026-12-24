const rawBaseUrl = import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8000'

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '')

let inflightRefreshPromise = null

async function parseJsonSafely(response) {
  try {
    const rawText = await response.text()
    if (!rawText) return null
    return JSON.parse(rawText)
  } catch {
    return null
  }
}

async function requestAuthJson(path, { method = 'POST', body, accessToken } = {}) {
  let response
  const headers = {
    'X-Requested-With': 'AccessHub',
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      credentials: 'include',
      body: body !== undefined ? JSON.stringify(body) : undefined,
    })
  } catch {
    return {
      ok: false,
      status: 0,
      networkError: true,
      code: 'NETWORK_ERROR',
      message:
        'Unable to reach the AccessHub server. Please confirm the backend is running and try again.',
      errors: {},
      data: null,
    }
  }

  const data = await parseJsonSafely(response)
  const ok = response.ok && data?.success !== false

  return {
    ok,
    status: response.status,
    networkError: false,
    code: data?.code || null,
    message:
      data?.message ||
      (ok
        ? 'Request completed.'
        : response.status >= 500
          ? 'The server encountered an unexpected error. Please try again later.'
          : 'Request failed. Please review your input and try again.'),
    errors:
      data?.errors && typeof data.errors === 'object' ? data.errors : {},
    data,
  }
}

export async function registerStudentAccount(payload) {
  const result = await requestAuthJson('/api/auth/register', {
    method: 'POST',
    body: payload,
  })

  return {
    ok: result.ok && result.status === 201,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
    errors: result.errors,
    user: result.data?.user || null,
    otpSent: Boolean(result.data?.otpSent),
    requiresOtpResend: Boolean(result.data?.requiresOtpResend),
    retryAfterSeconds: result.data?.retryAfterSeconds ?? 0,
  }
}

export async function sendVerificationOtp({ email }) {
  const result = await requestAuthJson('/api/auth/send-otp', {
    method: 'POST',
    body: { email },
  })

  return {
    ok: result.ok,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
    retryAfterSeconds: result.data?.retryAfterSeconds ?? 0,
  }
}

export async function verifyEmailOtp({ email, otp }) {
  const result = await requestAuthJson('/api/auth/verify-otp', {
    method: 'POST',
    body: { email, otp },
  })

  return {
    ok: result.ok,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
  }
}

export async function loginUserAccount({ email, password, rememberMe = false }) {
  const result = await requestAuthJson('/api/auth/login', {
    method: 'POST',
    body: { email, password, rememberMe },
  })

  return {
    ok: result.ok,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
    errors: result.errors,
    accessToken: result.data?.accessToken || null,
    user: result.data?.user || null,
  }
}

export async function refreshAuthSession() {
  if (inflightRefreshPromise) {
    return inflightRefreshPromise
  }

  inflightRefreshPromise = requestAuthJson('/api/auth/refresh', {
    method: 'POST',
  })
    .then((result) => ({
      ok: result.ok,
      status: result.status,
      networkError: result.networkError,
      code: result.code,
      message: result.message,
      accessToken: result.data?.accessToken || null,
      user: result.data?.user || null,
    }))
    .finally(() => {
      inflightRefreshPromise = null
    })

  return inflightRefreshPromise
}

export async function logoutUserAccount() {
  return requestAuthJson('/api/auth/logout', {
    method: 'POST',
  })
}

export async function fetchCurrentUser(accessToken) {
  const result = await requestAuthJson('/api/auth/me', {
    method: 'GET',
    accessToken,
  })

  return {
    ok: result.ok,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
    user: result.data?.user || null,
  }
}

export async function requestPasswordReset({ email }) {
  const result = await requestAuthJson('/api/auth/forgot-password', {
    method: 'POST',
    body: { email },
  })

  return {
    ok: result.ok,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
    retryAfterSeconds: result.data?.retryAfterSeconds ?? 0,
  }
}

export async function verifyPasswordResetOtp({ email, otp }) {
  const result = await requestAuthJson('/api/auth/verify-reset-otp', {
    method: 'POST',
    body: { email, otp },
  })

  return {
    ok: result.ok,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
  }
}

export async function resetAccountPassword({
  email,
  otp,
  newPassword,
  confirmPassword,
}) {
  const result = await requestAuthJson('/api/auth/reset-password', {
    method: 'POST',
    body: { email, otp, newPassword, confirmPassword },
  })

  return {
    ok: result.ok,
    status: result.status,
    networkError: result.networkError,
    code: result.code,
    message: result.message,
    errors: result.errors,
  }
}
