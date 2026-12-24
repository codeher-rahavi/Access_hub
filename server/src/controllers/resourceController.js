import {
  createResourceWithFiles,
  discoverResources,
  getAuthorizedResourceCover,
  getAuthorizedResourceDocument,
  getPublishedResourceDetail,
} from '../services/resourceService.js'

function sanitizeContentDispositionFilename(name, fallback = 'resource') {
  const cleaned = String(name || fallback)
    .replace(/[\r\n"\\/\x00-\x1f\x7f]/g, '_')
    .trim()
    .slice(0, 180)
  return cleaned || fallback
}

export async function createResource(req, res, next) {
  try {
    const resource = await createResourceWithFiles({
      user: req.user,
      body: req.body,
      uploadedFiles: req.validatedResourceFiles || {},
    })

    return res.status(201).json({
      success: true,
      message: 'Resource published successfully.',
      resource,
    })
  } catch (error) {
    return next(error)
  }
}

export async function listResources(req, res, next) {
  try {
    const result = await discoverResources({
      query: req.query,
      user: req.user,
    })

    return res.status(200).json({
      success: true,
      ...result,
    })
  } catch (error) {
    return next(error)
  }
}

export async function getResourceById(req, res, next) {
  try {
    const resource = await getPublishedResourceDetail({
      resourceId: req.params.id,
      user: req.user,
    })

    return res.status(200).json({
      success: true,
      resource,
    })
  } catch (error) {
    return next(error)
  }
}

export async function streamResourceCover(req, res, next) {
  try {
    const cover = await getAuthorizedResourceCover({
      resourceId: req.params.id,
      user: req.user,
    })

    const safeFilename = sanitizeContentDispositionFilename(
      cover.originalName,
      'cover',
    )

    res.setHeader('Content-Type', cover.mimeType)
    res.setHeader('Content-Length', String(cover.sizeBytes))
    res.setHeader('Content-Disposition', `inline; filename="${safeFilename}"`)
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, max-age=300')

    cover.stream.on('error', (streamErr) => {
      if (!res.headersSent) {
        next(streamErr)
      } else {
        res.destroy(streamErr)
      }
    })

    cover.stream.pipe(res)
  } catch (error) {
    return next(error)
  }
}

export async function streamResourceDocument(req, res, next) {
  try {
    const downloadParam = String(req.query?.download || '')
      .trim()
      .toLowerCase()
    const downloadRequested = downloadParam === 'true' || downloadParam === '1'

    const docFile = await getAuthorizedResourceDocument({
      resourceId: req.params.id,
      user: req.user,
      downloadRequested,
    })

    const safeFilename = sanitizeContentDispositionFilename(
      docFile.originalName,
      'document.pdf',
    )

    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Length', String(docFile.sizeBytes))
    res.setHeader(
      'Content-Disposition',
      `${docFile.disposition}; filename="${safeFilename}"`,
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Cache-Control', 'private, no-store')

    docFile.stream.on('error', (streamErr) => {
      if (!res.headersSent) {
        next(streamErr)
      } else {
        res.destroy(streamErr)
      }
    })

    docFile.stream.pipe(res)
  } catch (error) {
    return next(error)
  }
}
