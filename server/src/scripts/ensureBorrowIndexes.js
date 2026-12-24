import path from 'node:path'
import { fileURLToPath } from 'node:url'
import '../config/loadEnv.js'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import BorrowRequest, {
  BORROW_REQUEST_INDEX_SPECS,
} from '../models/BorrowRequest.js'

function canonicalJson(value) {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value)
  }
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(',')}]`
  }
  const keys = Object.keys(value).sort()
  return `{${keys
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
    .join(',')}}`
}

function normalizePartialFilter(expr) {
  if (!expr || typeof expr !== 'object') return null
  return canonicalJson(expr)
}

function isMatchingIndexDefinition(existingIndex, spec) {
  const existingKeys = JSON.stringify(existingIndex.key || {})
  const expectedKeys = JSON.stringify(spec.keys || {})
  if (existingKeys !== expectedKeys) {
    return false
  }

  const existingUnique = Boolean(existingIndex.unique)
  const expectedUnique = Boolean(spec.options?.unique)
  if (existingUnique !== expectedUnique) {
    return false
  }

  const existingPartial = normalizePartialFilter(
    existingIndex.partialFilterExpression,
  )
  const expectedPartial = normalizePartialFilter(
    spec.options?.partialFilterExpression,
  )
  return existingPartial === expectedPartial
}

async function listCollectionIndexesSafely(collection) {
  try {
    return await collection.indexes()
  } catch (error) {
    if (error?.code === 26 || error?.codeName === 'NamespaceNotFound') {
      return []
    }
    throw error
  }
}

/**
 * Controlled, idempotent index creation helper for the borrow_requests collection.
 * Never calls syncIndexes() or dropIndexes(), never drops or replaces conflicting
 * indexes, and strictly verifies the active database before applying changes.
 */
export async function ensureBorrowIndexes({
  expectedDbName = 'AccessHub_Test',
  manageConnection = false,
} = {}) {
  let openedHere = false
  if (manageConnection || mongoose.connection.readyState === 0) {
    if (expectedDbName === 'AccessHub_Test' && process.env.NODE_ENV !== 'test') {
      throw new Error(
        'Refusing to run test borrowing index setup outside NODE_ENV=test.',
      )
    }
    await connectDB()
    openedHere = true
  }

  try {
    const activeDbName = mongoose.connection.name
    if (expectedDbName && activeDbName !== expectedDbName) {
      throw new Error(
        `Database guard blocked index setup: expected "${expectedDbName}", got "${activeDbName}".`,
      )
    }

    const collection = BorrowRequest.collection
    const existingIndexes = await listCollectionIndexesSafely(collection)
    const verifiedIndexes = []

    for (const spec of BORROW_REQUEST_INDEX_SPECS) {
      const byName = existingIndexes.find((idx) => idx.name === spec.name)
      if (byName) {
        if (!isMatchingIndexDefinition(byName, spec)) {
          throw new Error(
            `Conflicting existing index definition for "${spec.name}" on ${collection.collectionName}. Resolve manually without automated drop.`,
          )
        }
        verifiedIndexes.push(spec.name)
        continue
      }

      const expectedKeysJson = JSON.stringify(spec.keys)
      const bySameKeys = existingIndexes.find(
        (idx) => JSON.stringify(idx.key || {}) === expectedKeysJson,
      )
      if (bySameKeys) {
        throw new Error(
          `Conflicting existing index "${bySameKeys.name}" already uses keys ${expectedKeysJson} on ${collection.collectionName}. Resolve manually without automated drop.`,
        )
      }

      const createdName = await collection.createIndex(spec.keys, spec.options)
      verifiedIndexes.push(createdName)
    }

    return verifiedIndexes
  } finally {
    if (openedHere && mongoose.connection.readyState !== 0) {
      await mongoose.connection.close()
    }
  }
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))

if (isDirectExecution) {
  ensureBorrowIndexes({
    expectedDbName: 'AccessHub_Test',
    manageConnection: true,
  })
    .then((names) => {
      console.log(
        `[index-setup] Verified ${names.length} borrow_requests indexes on AccessHub_Test: ${names.join(', ')}`,
      )
    })
    .catch((error) => {
      console.error(`[index-setup] Failed: ${error.message}`)
      process.exit(1)
    })
}
