import { useEffect, useState } from 'react'
import { useAuth } from '../../routes/hooks/useAuth'
import { getResourceCover } from '../../routes/services/resourceService'

export function ProtectedCoverImage({
  resourceId,
  coverUrl,
  alt,
  className = '',
  fallbackClassName = '',
  iconClassName = 'text-title-md',
  onUnavailable,
}) {
  const { accessToken, refreshSession } = useAuth()
  const [imageState, setImageState] = useState({
    url: null,
    status: coverUrl || resourceId ? 'loading' : 'empty',
  })

  useEffect(() => {
    if (!coverUrl && !resourceId) {
      return undefined
    }

    const controller = new AbortController()
    let createdObjectUrl = null

    async function loadCover() {
      setImageState({ url: null, status: 'loading' })
      const result = await getResourceCover({
        resourceId,
        coverUrl,
        accessToken,
        refreshSession,
        signal: controller.signal,
      })

      if (controller.signal.aborted) {
        if (result.objectUrl) {
          URL.revokeObjectURL(result.objectUrl)
        }
        return
      }

      if (result.ok && result.objectUrl) {
        createdObjectUrl = result.objectUrl
        setImageState({ url: result.objectUrl, status: 'loaded' })
      } else {
        setImageState({ url: null, status: 'error' })
        if (typeof onUnavailable === 'function') {
          onUnavailable(result)
        }
      }
    }

    loadCover()

    return () => {
      controller.abort()
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl)
      }
    }
  }, [resourceId, coverUrl, accessToken, refreshSession, onUnavailable])

  if (imageState.status === 'loading') {
    return (
      <div
        aria-hidden="true"
        className={`animate-pulse bg-light-surface-container dark:bg-dark-surface-container ${fallbackClassName}`}
      />
    )
  }

  if (imageState.status === 'loaded' && imageState.url) {
    return (
      <img
        src={imageState.url}
        alt={alt}
        onError={() => setImageState({ url: null, status: 'error' })}
        className={className}
      />
    )
  }

  return (
    <div
      className={`bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant ${fallbackClassName}`}
    >
      <span className={`material-symbols-outlined ${iconClassName}`} aria-hidden="true">
        menu_book
      </span>
    </div>
  )
}
