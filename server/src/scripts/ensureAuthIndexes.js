import '../config/loadEnv.js'
import mongoose from 'mongoose'
import { connectDB } from '../config/db.js'
import EmailOtp from '../models/EmailOtp.js'
import RefreshSession from '../models/RefreshSession.js'
import Resource from '../models/Resource.js'
import User from '../models/User.js'

/**
 * Controlled, idempotent index creation script for AccessHub auth collections.
 * Never drops collections, never calls syncIndexes() or dropIndexes().
 */
async function ensureCollectionIndex(collection, keys, options) {
  const createdName = await collection.createIndex(keys, options)
  console.log(
    `[index-setup] Verified index "${createdName}" on ${collection.collectionName}`,
  )
}

async function ensureAuthIndexes() {
  const conn = await connectDB()
  try {
    const dbName = conn.connection.name
    console.log(`[index-setup] Connected to database "${dbName}".`)

    // Ensure unique normalized email index on users only if no duplicates exist
    const dupGroups = await User.collection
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

    if ((dupGroups[0]?.duplicates || 0) > 0) {
      throw new Error(
        'Duplicate normalized emails exist in users collection; resolve before indexing.',
      )
    }

    await ensureCollectionIndex(
      User.collection,
      { email: 1 },
      { unique: true, name: 'users_email_unique' },
    )

    await ensureCollectionIndex(
      EmailOtp.collection,
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: 'email_otps_ttl' },
    )
    await ensureCollectionIndex(
      EmailOtp.collection,
      { userId: 1, purpose: 1, consumedAt: 1 },
      { name: 'email_otps_user_purpose_consumed' },
    )
    await ensureCollectionIndex(
      EmailOtp.collection,
      { email: 1, purpose: 1, consumedAt: 1 },
      { name: 'email_otps_email_purpose_consumed' },
    )

    await ensureCollectionIndex(
      RefreshSession.collection,
      { tokenHash: 1 },
      { unique: true, name: 'refresh_sessions_token_unique' },
    )
    await ensureCollectionIndex(
      RefreshSession.collection,
      { expiresAt: 1 },
      { expireAfterSeconds: 0, name: 'refresh_sessions_ttl' },
    )
    await ensureCollectionIndex(
      RefreshSession.collection,
      { userId: 1, revokedAt: 1 },
      { name: 'refresh_sessions_user_revoked' },
    )

    await ensureCollectionIndex(
      Resource.collection,
      { slug: 1 },
      { unique: true, name: 'resources_slug_unique' },
    )
    await ensureCollectionIndex(
      Resource.collection,
      { ownerId: 1, createdAt: -1 },
      { name: 'resources_owner_created' },
    )
    await ensureCollectionIndex(
      Resource.collection,
      {
        moderationStatus: 1,
        format: 1,
        department: 1,
        subject: 1,
        academicYearBucket: 1,
        createdAt: -1,
      },
      { name: 'resources_discover_filter' },
    )
    await ensureCollectionIndex(
      Resource.collection,
      { 'documentFile.sha256': 1 },
      { sparse: true, name: 'resources_document_sha256' },
    )

    console.log('[index-setup] All authentication and resource indexes verified successfully.')
  } finally {
    await mongoose.connection.close()
  }
}

ensureAuthIndexes().catch((error) => {
  console.error(`[index-setup] Failed: ${error.message}`)
  process.exit(1)
})
