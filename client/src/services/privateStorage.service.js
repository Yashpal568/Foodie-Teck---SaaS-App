import { supabase } from '@/lib/supabase'
import { verifyAdminSession } from '@/lib/adminAuth'
import { recordRestaurantUpload, markRestaurantUploadDeleted } from '@/services/uploadMetadata.service'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const PRIVATE_BUCKETS = {
  LEGAL: 'restaurant-legal-documents',
  PAYMENT_PROOF: 'restaurant-payment-proofs',
}

export const ALLOWED_PRIVATE_MIME_TYPES = {
  [PRIVATE_BUCKETS.LEGAL]: new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/avif',
    'application/pdf',
  ]),
  [PRIVATE_BUCKETS.PAYMENT_PROOF]: new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/avif',
  ]),
}

export const MAX_PRIVATE_FILE_BYTES = 5 * 1024 * 1024 // 5 MB
export const DEFAULT_SIGNED_URL_TTL_SECONDS = 120 // 2 minutes

export function parsePrivateStorageRef(ref) {
  if (!ref || typeof ref !== 'string') return null
  if (!ref.startsWith('supabase-storage://')) return null
  const withoutScheme = ref.slice('supabase-storage://'.length)
  const slashIdx = withoutScheme.indexOf('/')
  if (slashIdx <= 0) return null
  const bucket = withoutScheme.slice(0, slashIdx)
  const storagePath = withoutScheme.slice(slashIdx + 1)
  if (!bucket || !storagePath) return null
  return { bucket, storagePath }
}

export function validatePrivateDocument(fileOrBlob, bucket) {
  if (!fileOrBlob) throw new Error('No document file provided.')
  const allowed = ALLOWED_PRIVATE_MIME_TYPES[bucket]
  if (!allowed) throw new Error(`Unsupported private storage bucket: ${bucket}`)

  const size = Number(fileOrBlob.size || 0)
  if (size <= 0) throw new Error('Uploaded file is empty.')
  if (size > MAX_PRIVATE_FILE_BYTES) {
    throw new Error('Document exceeds maximum allowed size of 5 MB.')
  }

  const mime = String(fileOrBlob.type || '').toLowerCase()
  if (!allowed.has(mime)) {
    throw new Error(
      bucket === PRIVATE_BUCKETS.LEGAL
        ? 'Unsupported file type. Only JPEG, PNG, WEBP, AVIF, and PDF documents are allowed.'
        : 'Unsupported file type. Only JPEG, PNG, WEBP, and AVIF screenshots are allowed.'
    )
  }
}

export function buildTenantStoragePath(restaurantId, originalFilename = 'document') {
  if (!UUID_REGEX.test(String(restaurantId || ''))) {
    throw new Error('Valid restaurant UUID is required for tenant-scoped storage paths.')
  }
  const cleanName = String(originalFilename || 'document')
    .replace(/\.\.+/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80) || 'document'

  const uniquePart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)

  return `${restaurantId}/${Date.now()}-${uniquePart}-${cleanName}`
}

export async function cleanupOrphanedUpload({
  bucket,
  storagePath,
  restaurantId,
  category,
  storageRef = '',
}) {
  const result = { storageRemoved: false, metadataMarkedDeleted: false, orphanRef: storageRef || `supabase-storage://${bucket}/${storagePath}` }

  if (restaurantId && category && storageRef) {
    try {
      await markRestaurantUploadDeleted({ restaurantId, category, fileUrl: storageRef })
      result.metadataMarkedDeleted = true
    } catch (metaErr) {
      console.warn('[PrivateStorage] Orphan metadata cleanup notice:', metaErr?.message || metaErr)
    }
  }

  if (bucket && storagePath) {
    try {
      const storageBucketApi = supabase.storage?.from?.(bucket)
      if (storageBucketApi && typeof storageBucketApi.remove === 'function') {
        const { error: removeErr } = await storageBucketApi.remove([storagePath])
        if (!removeErr) {
          result.storageRemoved = true
        } else {
          console.warn('[PrivateStorage][ORPHAN_CLEANUP_PENDING]', {
            bucket,
            storagePath,
            restaurantId,
            reason: removeErr.message,
          })
        }
      }
    } catch (removeEx) {
      console.warn('[PrivateStorage][ORPHAN_CLEANUP_PENDING]', {
        bucket,
        storagePath,
        restaurantId,
        reason: removeEx?.message || 'Storage remove failed',
      })
    }
  }

  return result
}

export async function uploadPrivateDocument({
  fileOrBase64,
  bucket,
  restaurantId,
  category,
  originalFilename = '',
  mimeType = '',
  fileSize = 0,
  relatedEntityId = '',
}) {
  if (!fileOrBase64) throw new Error('No file provided for private upload.')
  if (!UUID_REGEX.test(String(restaurantId || ''))) {
    throw new Error('Valid restaurant UUID is required.')
  }

  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) {
    throw new Error('Authentication required before uploading private documents.')
  }

  // Verify restaurant ownership before uploading
  const { data: restRow, error: restErr } = await supabase
    .from('restaurants')
    .select('id, owner_id')
    .eq('id', restaurantId)
    .maybeSingle()

  if (restErr || !restRow) {
    throw new Error('Restaurant record not found or access denied.')
  }
  if (restRow.owner_id && restRow.owner_id !== user.id) {
    throw new Error('Unauthorized: You do not own this restaurant.')
  }

  let payload = null
  let resolvedFilename = originalFilename
  let resolvedMime = mimeType
  let resolvedSize = Number(fileSize || 0)

  if (fileOrBase64 instanceof File || fileOrBase64 instanceof Blob) {
    validatePrivateDocument(fileOrBase64, bucket)
    payload = fileOrBase64
    resolvedFilename = resolvedFilename || fileOrBase64.name || 'document'
    resolvedMime = resolvedMime || fileOrBase64.type || ''
    resolvedSize = resolvedSize || Number(fileOrBase64.size || 0)
  } else if (typeof fileOrBase64 === 'string' && fileOrBase64.startsWith('data:')) {
    const match = fileOrBase64.match(/^data:([a-zA-Z0-9/+.-]+);base64,/)
    const parsedMime = match ? match[1].toLowerCase() : ''
    const res = await fetch(fileOrBase64)
    const blob = await res.blob()
    const effectiveBlob = blob.type ? blob : new Blob([blob], { type: parsedMime })
    validatePrivateDocument(effectiveBlob, bucket)
    payload = effectiveBlob
    resolvedMime = resolvedMime || effectiveBlob.type || parsedMime
    resolvedSize = resolvedSize || Number(effectiveBlob.size || 0)
    const ext = (resolvedMime.split('/')[1] || 'bin').replace('jpeg', 'jpg')
    resolvedFilename = resolvedFilename || `${category || 'document'}.${ext}`
  } else {
    throw new Error('Unsupported file payload for private upload.')
  }

  const storagePath = buildTenantStoragePath(restaurantId, resolvedFilename)

  const { error: uploadErr } = await supabase.storage
    .from(bucket)
    .upload(storagePath, payload, {
      contentType: resolvedMime || undefined,
      upsert: false,
    })

  if (uploadErr) {
    throw new Error(uploadErr.message || 'Private storage upload failed.')
  }

  const storageRef = `supabase-storage://${bucket}/${storagePath}`

  let insertedMeta = null
  try {
    insertedMeta = await recordRestaurantUpload({
      restaurantId,
      category,
      fileUrl: storageRef,
      storageBucket: bucket,
      storagePath,
      publicId: '',
      originalFilename: resolvedFilename,
      mimeType: resolvedMime,
      fileSize: resolvedSize,
      storageProvider: 'supabase_storage',
      relatedEntityId,
      replaceExistingActive: false,
      strict: true,
    })
  } catch (metaErr) {
    const cleanup = await cleanupOrphanedUpload({
      bucket,
      storagePath,
      restaurantId,
      category,
      storageRef,
    })
    const err = new Error(metaErr?.message || 'Failed to record private document metadata.')
    err.orphanInfo = cleanup
    throw err
  }

  return {
    uploadId: insertedMeta?.id || null,
    bucket,
    storagePath,
    storageRef,
    originalFilename: resolvedFilename,
    mimeType: resolvedMime,
    fileSize: resolvedSize,
    uploadedBy: user.id,
  }
}

export async function createPrivateSignedUrl({
  bucket,
  storagePath,
  storageRef,
  expiresIn = DEFAULT_SIGNED_URL_TTL_SECONDS,
  requireAdmin = true,
}) {
  if (requireAdmin) {
    const adminSession = await verifyAdminSession()
    if (!adminSession.authenticated) {
      throw new Error('Unauthorized: Platform Admin authentication is required.')
    }
  } else {
    const { data: { user }, error: authErr } = await supabase.auth.getUser()
    if (authErr || !user) {
      throw new Error('Authentication required to access private documents.')
    }
  }

  const parsed = storageRef ? parsePrivateStorageRef(storageRef) : null
  const targetBucket = bucket || parsed?.bucket
  const targetPath = storagePath || parsed?.storagePath

  if (!targetBucket || !targetPath) {
    throw new Error('Missing private storage bucket or object path.')
  }

  const { data, error } = await supabase.storage
    .from(targetBucket)
    .createSignedUrl(targetPath, expiresIn)

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate short-lived signed URL.')
  }

  return {
    signedUrl: data.signedUrl,
    expiresAt: Date.now() + expiresIn * 1000,
  }
}
