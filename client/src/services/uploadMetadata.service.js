import { supabase } from '@/lib/supabase'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const ASSET_VISIBILITY_BY_CATEGORY = {
  Logo: 'public_media',
  'Cover Banner': 'public_media',
  'Menu Item': 'public_media',
  'FSSAI Document': 'private_legal',
  'Payment Proof': 'private_payment_proof',
}

export async function recordRestaurantUpload({
  restaurantId,
  category,
  fileUrl,
  storageBucket = '',
  storagePath = '',
  publicId = '',
  originalFilename = '',
  mimeType = '',
  fileSize = 0,
  storageProvider = 'cloudinary',
  relatedEntityId = '',
  replaceExistingActive = false,
  strict = false,
}) {
  if (!UUID_REGEX.test(String(restaurantId || '')) || !fileUrl) return null

  try {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      if (strict) throw new Error('Authenticated user required to record upload metadata.')
      return null
    }

    const nowIso = new Date().toISOString()

    if (replaceExistingActive) {
      await supabase
        .from('restaurant_uploads')
        .update({ status: 'replaced', replaced_at: nowIso })
        .eq('restaurant_id', restaurantId)
        .eq('category', category)
        .eq('status', 'active')
    }

    const visibility = ASSET_VISIBILITY_BY_CATEGORY[category] || 'public_media'

    const { data, error } = await supabase
      .from('restaurant_uploads')
      .insert({
        restaurant_id: restaurantId,
        uploaded_by: user.id,
        category,
        visibility,
        storage_provider: storageProvider,
        storage_bucket: storageBucket,
        storage_path: storagePath,
        public_id: publicId,
        file_url: fileUrl,
        original_filename: originalFilename || 'upload',
        mime_type: mimeType || '',
        file_size: Number(fileSize || 0),
        status: 'active',
        related_entity_id: String(relatedEntityId || ''),
        created_at: nowIso,
      })
      .select('*')
      .maybeSingle()

    if (error) {
      if (strict) throw new Error(error.message || 'Failed to persist upload metadata.')
      console.warn('[UploadMetadata] Audit insert skipped:', error.message)
      return null
    }
    return data
  } catch (err) {
    if (strict) throw err
    console.warn('[UploadMetadata] Audit trail notice:', err?.message || err)
    return null
  }
}

export async function markPreviousUploadsReplaced({
  restaurantId,
  category,
  excludeUploadId = null,
  excludeFileUrl = '',
  createdBefore = '',
}) {
  if (!UUID_REGEX.test(String(restaurantId || ''))) return { ok: false, error: 'Invalid restaurantId' }
  try {
    let query = supabase
      .from('restaurant_uploads')
      .update({ status: 'replaced', replaced_at: new Date().toISOString() })
      .eq('restaurant_id', restaurantId)
      .eq('category', category)
      .eq('status', 'active')

    if (excludeUploadId) {
      query = query.neq('id', excludeUploadId)
    }
    if (excludeFileUrl) {
      query = query.neq('file_url', excludeFileUrl)
    }
    if (createdBefore) {
      query = query.lt('created_at', createdBefore)
    }

    const { error } = await query
    if (error) {
      console.warn('[UploadMetadata] Mark previous replaced warning:', error.message)
      return { ok: false, error: error.message }
    }
    return { ok: true }
  } catch (err) {
    console.warn('[UploadMetadata] Mark previous replaced error:', err?.message || err)
    return { ok: false, error: err?.message || 'Unknown error' }
  }
}

export async function markRestaurantUploadDeleted({ restaurantId, category, fileUrl = '' }) {
  if (!UUID_REGEX.test(String(restaurantId || ''))) return
  try {
    let query = supabase
      .from('restaurant_uploads')
      .update({ status: 'deleted', replaced_at: new Date().toISOString() })
      .eq('restaurant_id', restaurantId)
      .eq('category', category)
      .eq('status', 'active')

    if (fileUrl) {
      query = query.eq('file_url', fileUrl)
    }

    await query
  } catch (err) {
    console.warn('[UploadMetadata] Delete status update notice:', err?.message || err)
  }
}
