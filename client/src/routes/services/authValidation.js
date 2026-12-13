export const INSTITUTIONAL_EMAIL_FORMAT = 'studentname.departmentYY@bitsathy.ac.in'

const INSTITUTIONAL_EMAIL_REGEX = /^[a-z][a-z0-9]*\.[a-z]{2,10}\d{2}@bitsathy\.ac\.in$/i

export function isInstitutionalEmail(email) {
  return INSTITUTIONAL_EMAIL_REGEX.test(email.trim())
}
