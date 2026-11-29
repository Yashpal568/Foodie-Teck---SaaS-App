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
  const ref = storageRef || `supabase-storage://${bucket}/${storagePath}`
  const result = {
    storageRemoved: false,
    metadataMarkedDeleted: false,
    auditPersisted: false,
    orphanRef: ref,
  }

  if (restaurantId && category && ref) {
    try {
      await markRestaurantUploadDeleted({ restaurantId, category, fileUrl: ref })
      result.metadataMarkedDeleted = true
    } catch (metaErr) {
      console.warn('[PrivateStorage] Orphan metadata cleanup notice:', metaErr?.message || metaErr)
    }
  }

  let failureReason = ''
  if (bucket && storagePath && Object.values(PRIVATE_BUCKETS).includes(bucket)) {
    try {
      const storageBucketApi = supabase.storage?.from?.(bucket)
      if (storageBucketApi && typeof storageBucketApi.remove === 'function') {
        const { error: removeErr } = await storageBucketApi.remove([storagePath])
        if (!removeErr) {
          result.storageRemoved = true
        } else {
          failureReason = removeErr.message || 'Storage remove denied'
        }
      } else {
        failureReason = 'Storage remove API unavailable'
      }
    } catch (removeEx) {
      failureReason = removeEx?.message || 'Storage remove failed'
    }
  }

  // Persist durable orphan recovery record in audit_logs whenever Storage removal did not succeed
  // Requires valid tenant UUID and tenant-scoped path (never writes restaurant_id: null)
  const hasValidTenantScope =
    UUID_REGEX.test(String(restaurantId || '')) &&
    Object.values(PRIVATE_BUCKETS).includes(bucket) &&
    String(storagePath || '').startsWith(`${restaurantId}/`)

  if (!result.storageRemoved && hasValidTenantScope) {
    try {
      const { data: { user } = {} } = (await supabase.auth.getUser?.()) || {}
      const { error: auditErr } = await supabase.from('audit_logs').insert({
        restaurant_id: restaurantId,
        action: `ORPHAN_CLEANUP_PENDING: ${ref} (${category || 'Private Document'}) — ${failureReason || 'Pending admin cleanup'}`,
        actor: user?.email || user?.id || 'Authenticated Merchant',
        severity: 'WARNING',
        type: 'ORPHAN_CLEANUP_PENDING',
      })
      if (!auditErr) {
        result.auditPersisted = true
      }
    } catch (auditEx) {
      console.warn('[PrivateStorage][ORPHAN_CLEANUP_PENDING]', {
        bucket,
        storagePath,
        restaurantId,
        reason: failureReason || auditEx?.message,
      })
    }
  }

  return result
}

/**
 * Authorized Platform Admin retry for orphaned private Storage objects.
 * Refuses to delete legacy Cloudinary URLs or any currently active/referenced document.
 */
export async function retryOrphanedStorageCleanup({
  bucket,
  storagePath,
  restaurantId,
  uploadId = null,
}) {
  const adminSession = await verifyAdminSession()
  if (!adminSession.authenticated) {
    throw new Error('Unauthorized: Platform Admin authentication is required.')
  }

  if (!Object.values(PRIVATE_BUCKETS).includes(bucket)) {
    throw new Error('Refused: Only private Supabase Storage buckets are eligible for orphan cleanup.')
  }
  if (!storagePath || String(storagePath).startsWith('http')) {
    throw new Error('Refused: Invalid private object path.')
  }

  const ref = `supabase-storage://${bucket}/${storagePath}`

  // Safety guard: never delete a document currently referenced as active on restaurant or payment verification
  if (UUID_REGEX.test(String(restaurantId || ''))) {
    const [restRes, pvRes, activeUploadRes] = await Promise.all([
      supabase.from('restaurants').select('fssai_doc_url').eq('id', restaurantId).maybeSingle(),
      supabase.from('payment_verifications').select('id').eq('restaurant_id', restaurantId).eq('payment_proof_url', ref).limit(1),
      supabase.from('restaurant_uploads').select('id').eq('restaurant_id', restaurantId).eq('file_url', ref).eq('status', 'active').limit(1),
    ])

    if (
      restRes?.data?.fssai_doc_url === ref ||
      (pvRes?.data && pvRes.data.length > 0) ||
      (activeUploadRes?.data && activeUploadRes.data.length > 0)
    ) {
      throw new Error('Refused: Target object is currently referenced as an active document.')
    }
  }

  const { error: removeErr } = await supabase.storage.from(bucket).remove([storagePath])
  if (removeErr) {
    await supabase.from('audit_logs').insert({
      restaurant_id: UUID_REGEX.test(String(restaurantId || '')) ? restaurantId : null,
      action: `ORPHAN_CLEANUP_RETRY_FAILED: ${ref} — ${removeErr.message}`,
      actor: adminSession.admin?.email || adminSession.admin?.id || 'Platform Admin',
      severity: 'WARNING',
      type: 'ORPHAN_CLEANUP_RETRY_FAILED',
    })
    throw new Error(removeErr.message || 'Orphan storage cleanup retry failed.')
  }

  if (uploadId) {
    await supabase
      .from('restaurant_uploads')
      .update({ status: 'deleted', replaced_at: new Date().toISOString() })
      .eq('id', uploadId)
  }

  await supabase.from('audit_logs').insert({
    restaurant_id: UUID_REGEX.test(String(restaurantId || '')) ? restaurantId : null,
    action: `ORPHAN_CLEANUP_COMPLETED: ${ref}`,
    actor: adminSession.admin?.email || adminSession.admin?.id || 'Platform Admin',
    severity: 'INFO',
    type: 'ORPHAN_CLEANUP_COMPLETED',
  })

  return { ok: true, orphanRef: ref }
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
    createdAt: insertedMeta?.created_at || '',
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
