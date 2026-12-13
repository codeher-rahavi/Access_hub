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
    message:
      statusCode >= 500
        ? 'Internal Server Error'
        : err.message || 'Request failed',
  })
}
