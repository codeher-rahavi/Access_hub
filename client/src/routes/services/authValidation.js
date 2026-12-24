export const INSTITUTIONAL_EMAIL_FORMAT = 'studentname.departmentYY@bitsathy.ac.in'
export const GENERAL_INSTITUTIONAL_EMAIL_FORMAT = 'name@bitsathy.ac.in'

const INSTITUTIONAL_EMAIL_REGEX = /^[a-z][a-z0-9]*\.[a-z]{2,10}\d{2}@bitsathy\.ac\.in$/i
const GENERAL_INSTITUTIONAL_EMAIL_REGEX =
  /^[a-z0-9](?:[a-z0-9._+-]*[a-z0-9])?@bitsathy\.ac\.in$/i

export function isInstitutionalEmail(email) {
  if (typeof email !== 'string') return false
  return INSTITUTIONAL_EMAIL_REGEX.test(email.trim())
}

export function isAnyInstitutionalEmail(email) {
  if (typeof email !== 'string') return false
  const normalized = email.trim().toLowerCase()
  const atIndex = normalized.indexOf('@')
  if (atIndex <= 0) return false
  if (normalized.slice(0, atIndex).includes('..')) return false
  return GENERAL_INSTITUTIONAL_EMAIL_REGEX.test(normalized)
}
