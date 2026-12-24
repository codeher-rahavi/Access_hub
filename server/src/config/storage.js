import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export const SERVER_ROOT_DIR = path.resolve(__dirname, '../..')

export function getDefaultStorageRoot() {
  const configured = process.env.STORAGE_ROOT?.trim()
  if (configured) {
    return path.isAbsolute(configured)
      ? path.resolve(configured)
      : path.resolve(SERVER_ROOT_DIR, configured)
  }

  const folderName = process.env.NODE_ENV === 'test' ? 'storage-test' : 'storage'
  return path.resolve(SERVER_ROOT_DIR, folderName)
}

export function getStorageDirectories(customRoot) {
  const root = customRoot
    ? path.resolve(customRoot)
    : getDefaultStorageRoot()

  return {
    root,
    covers: path.join(root, 'covers'),
    documents: path.join(root, 'documents'),
    temp: path.join(root, 'temp'),
  }
}
