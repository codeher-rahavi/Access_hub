export const INSTITUTIONAL_DOMAIN = 'bitsathy.ac.in'
export const STUDENT_EMAIL_FORMAT = 'studentname.departmentYY@bitsathy.ac.in'

const GENERAL_INSTITUTIONAL_EMAIL_REGEX =
  /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@bitsathy\.ac\.in$/i

const STUDENT_INSTITUTIONAL_EMAIL_REGEX =
  /^[a-z][a-z0-9]*\.[a-z]{2,10}\d{2}@bitsathy\.ac\.in$/i

export function normalizeEmail(value) {
  if (typeof value !== 'string') {
    return ''
  }
  return value.trim().toLowerCase()
}

function hasValidLocalPartDots(normalizedEmail) {
  const atIndex = normalizedEmail.indexOf('@')
  if (atIndex <= 0) return false
  const localPart = normalizedEmail.slice(0, atIndex)
  return !localPart.includes('..')
}

export function isValidInstitutionalEmail(email) {
  const normalized = normalizeEmail(email)
  if (!normalized || !hasValidLocalPartDots(normalized)) {
    return false
  }
  return GENERAL_INSTITUTIONAL_EMAIL_REGEX.test(normalized)
}

export function isValidStudentEmail(email) {
  const normalized = normalizeEmail(email)
  if (!normalized) {
    return false
  }
  return STUDENT_INSTITUTIONAL_EMAIL_REGEX.test(normalized)
}

export function validateEmailForRole(email, role = 'student') {
  const normalizedEmail = normalizeEmail(email)

  if (!normalizedEmail) {
    return {
      valid: false,
      normalizedEmail,
      error: 'Institutional email address is required.',
    }
  }

  if (role === 'manager') {
    if (!isValidInstitutionalEmail(normalizedEmail)) {
      return {
        valid: false,
        normalizedEmail,
        error: `Email must be a valid @${INSTITUTIONAL_DOMAIN} institutional address.`,
      }
    }
    return { valid: true, normalizedEmail, error: '' }
  }

  if (!isValidStudentEmail(normalizedEmail)) {
    return {
      valid: false,
      normalizedEmail,
      error: `Student email must follow ${STUDENT_EMAIL_FORMAT}.`,
    }
  }

  return { valid: true, normalizedEmail, error: '' }
}
