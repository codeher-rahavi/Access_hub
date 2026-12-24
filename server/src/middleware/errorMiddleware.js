export function errorMiddleware(err, req, res, next) {
  if (res.headersSent) {
    next(err)
    return
  }

  const statusCode =
    res.statusCode && res.statusCode !== 200
      ? res.statusCode
      : err.statusCode || 500

  if (statusCode >= 500) {
    console.error('[server-error]', err?.message || 'Unexpected error')
  }

  res.status(statusCode).json({
    success: false,
    ...(statusCode < 500 && err?.code ? { code: err.code } : {}),
    message:
      statusCode >= 500
        ? 'Internal Server Error'
        : err.message || 'Request failed',
    ...(statusCode < 500 &&
    err?.errors &&
    typeof err.errors === 'object' &&
    Object.keys(err.errors).length > 0
      ? { errors: err.errors }
      : {}),
  })
}
