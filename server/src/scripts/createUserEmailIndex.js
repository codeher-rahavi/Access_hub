import 'dotenv/config'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import User from '../models/User.js'

/**
 * One-time controlled setup script to inspect existing AccessHub.users indexes
 * and create the normalized unique email index (`users_email_unique`).
 * Never imported or executed automatically at server startup or request time.
 */
async function createUserEmailIndex() {
  const conn = await connectDB()

  try {
    const collection = User.collection
    const existingIndexes = await collection.indexes()
    console.log(
      '[index-setup] Current indexes on AccessHub.users:',
      JSON.stringify(existingIndexes.map((idx) => ({ name: idx.name, key: idx.key, unique: Boolean(idx.unique) }))),
    )

    const existingEmailIndex = existingIndexes.find(
      (idx) => idx.key && idx.key.email === 1,
    )

    if (existingEmailIndex) {
      if (existingEmailIndex.unique && existingEmailIndex.name === 'users_email_unique') {
        console.log('[index-setup] Unique email index "users_email_unique" already exists.')
        return
      }
      throw new Error(
        `Conflicting email index "${existingEmailIndex.name}" already exists on AccessHub.users. Resolve manually before proceeding.`,
      )
    }

    const dupGroups = await collection
      .aggregate([
        { $match: { email: { $type: 'string', $ne: '' } } },
        {
          $group: {
            _id: { $toLower: { $trim: { input: '$email' } } },
            count: { $sum: 1 },
          },
        },
        { $match: { count: { $gt: 1 } } },
        { $count: 'duplicates' },
      ])
      .toArray()

    const duplicateCount = dupGroups[0]?.duplicates || 0
    if (duplicateCount > 0) {
      throw new Error(
        `Found ${duplicateCount} duplicate normalized email group(s). Deduplicate existing records before creating unique index.`,
      )
    }

    const createdName = await collection.createIndex(
      { email: 1 },
      { unique: true, name: 'users_email_unique' },
    )
    console.log(`[index-setup] Successfully created index "${createdName}" on AccessHub.users.`)
  } finally {
    await mongoose.connection.close()
  }
}

createUserEmailIndex().catch((error) => {
  console.error(`[index-setup] Failed: ${error.message}`)
  process.exit(1)
})
