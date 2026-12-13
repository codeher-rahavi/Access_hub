import User from '../models/User.js'
import {
  STUDENT_EMAIL_FORMAT,
  isValidStudentEmail,
  normalizeEmail,
} from '../utils/emailValidation.js'
import { hashPassword } from '../utils/passwordUtils.js'

const ALLOWED_ACADEMIC_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  'Graduate',
]

const ALLOWED_REGISTRATION_FIELDS = new Set([
  'fullName',
  'email',
  'department',
  'academicYear',
  'password',
  'confirmPassword',
])

export function validateRegistrationPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      isValid: false,
      errors: { body: 'Request body must be a JSON object.' },
    }
  }

  const keys = Object.keys(body)
  const unexpectedKeys = keys.filter(
    (key) => !ALLOWED_REGISTRATION_FIELDS.has(key),
  )

  if (unexpectedKeys.length > 0) {
    const errors = {}
    if (unexpectedKeys.includes('role')) {
      errors.role = 'Role assignment is not allowed during public registration.'
    } else {
      errors.fields = 'Unexpected field(s) in registration request.'
    }
    return { isValid: false, errors }
  }

  const errors = {}

  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : ''
  if (!fullName) {
    errors.fullName = 'Full name is required.'
  } else if (fullName.length > 120) {
    errors.fullName = 'Full name must be 120 characters or fewer.'
  }

  const normalizedEmail =
    typeof body.email === 'string' ? normalizeEmail(body.email) : ''
  if (!normalizedEmail) {
    errors.email = 'Institutional email address is required.'
  } else if (!isValidStudentEmail(normalizedEmail)) {
    errors.email = `Student email must follow ${STUDENT_EMAIL_FORMAT}.`
  }

  const department =
    typeof body.department === 'string' ? body.department.trim() : ''
  if (!department) {
    errors.department = 'Department is required.'
  } else if (department.length > 100) {
    errors.department = 'Department must be 100 characters or fewer.'
  }

  const academicYear =
    typeof body.academicYear === 'string' ? body.academicYear.trim() : ''
  if (!academicYear) {
    errors.academicYear = 'Academic year is required.'
  } else if (!ALLOWED_ACADEMIC_YEARS.includes(academicYear)) {
    errors.academicYear = `Academic year must be one of: ${ALLOWED_ACADEMIC_YEARS.join(', ')}.`
  }

  const password = typeof body.password === 'string' ? body.password : ''
  if (!password) {
    errors.password = 'Password is required.'
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.'
  } else if (password.length > 128) {
    errors.password = 'Password must be 128 characters or fewer.'
  }

  const confirmPassword =
    typeof body.confirmPassword === 'string' ? body.confirmPassword : ''
  if (!confirmPassword) {
    errors.confirmPassword = 'Password confirmation is required.'
  } else if (confirmPassword !== password) {
    errors.confirmPassword = 'Passwords do not match.'
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      fullName,
      email: normalizedEmail,
      department,
      academicYear,
      password,
    },
  }
}

export async function registerStudent(req, res, next) {
  try {
    const validation = validateRegistrationPayload(req.body)
    if (!validation.isValid) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed. Please review the submitted fields.',
        errors: validation.errors,
      })
    }

    const { fullName, email, department, academicYear, password } =
      validation.sanitized

    const existingUser = await User.findOne({ email }).select('_id').lean()
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this institutional email is already registered.',
      })
    }

    const passwordHash = await hashPassword(password)

    // Public registration strictly enforces student role and unverified initial state.
    const createdUser = await User.create({
      fullName,
      email,
      passwordHash,
      role: 'student',
      isVerified: false,
      standing: 'Active',
      department,
      academicYear,
      tokenVersion: 0,
    })

    const safeUser =
      typeof createdUser?.toJSON === 'function'
        ? createdUser.toJSON()
        : { ...createdUser }
    delete safeUser.passwordHash

    return res.status(201).json({
      success: true,
      message:
        'Student account created. Please verify your institutional email before signing in.',
      user: safeUser,
    })
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'An account with this institutional email is already registered.',
      })
    }

    if (error?.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid registration data.',
      })
    }

    return next(error)
  }
}
