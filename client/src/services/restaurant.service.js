import { supabase, getCachedSession } from '../lib/supabase'
import { uploadToCloudinaryWithMeta, isBase64Image } from './cloudinary.service'
import { uploadPrivateDocument, cleanupOrphanedUpload, PRIVATE_BUCKETS, parsePrivateStorageRef } from './privateStorage.service'
import { recordRestaurantUpload, markRestaurantUploadDeleted, markPreviousUploadsReplaced } from './uploadMetadata.service'
import { assertMerchantOperational } from '../lib/merchantAuth'

const PUBLIC_PROFILE_CACHE_TTL_MS = 15000
const publicProfileCache = new Map()

export const clearPublicProfileCache = (restaurantId = null) => {
  if (!restaurantId) {
    publicProfileCache.clear()
    return
  }
  publicProfileCache.delete(String(restaurantId))
}

const hasAuthenticatedSession = async () => {
  try {
    const res = await supabase?.auth?.getSession?.()
    return Boolean(res?.data?.session?.user)
  } catch {
    return false
  }
}

const formatPublicRestaurantProfile = (row) => {
  if (!row) return null
  const cleanName = (row.business_name || '').trim() || 'Restaurant Menu'
  return {
    ...row,
    name: cleanName,
    business_name: cleanName,
    logo_url: row.logo_url || '',
    cover_url: row.cover_url || '',
    description: row.description || 'Multi-Cuisine • Gourmet Dining',
    cuisine: 'Multi-Cuisine',
  }
}

/** Get the current logged-in user's restaurant ID from Supabase session */
export const getMyRestaurant = async () => {

  const { data: { session } } = await getCachedSession()
  const user = session?.user
  if (!user) return null

  const { data } = await supabase
    .from('restaurants')
    .select('*')
    .eq('owner_id', user.id)
    .maybeSingle()

  if (data?.id) {
    sessionStorage.setItem('servora_restaurant_id', data.id)
    if (data.gstin === undefined || data.gstin === null) {
      try {
        data.gstin = localStorage.getItem(`servora_restaurant_gstin_${data.id}`) || ''
      } catch {
        // ignore storage error
      }
    }
  }

  return data
}

/** Update restaurant profile */
export const updateRestaurantProfile = async (restaurantId, profileData) => {
  const uuid = await ensureValidRestaurantUUID(restaurantId)
  if (!uuid) throw new Error("Could not resolve a valid UUID for this restaurant.")
  await assertMerchantOperational(uuid)

  let rawLogo = profileData.logo_url || profileData.avatar || ''
  let rawCover = profileData.cover_url || profileData.cover || ''
  let rawFssaiDoc = profileData.fssai_doc_url ?? profileData.fssaiDocUrl
  const name = profileData.business_name || profileData.name || ''

  // 1. Upload Base64 / File to Cloudinary CDN to prevent DB egress bloat
  let logo = rawLogo
  let cover = rawCover
  let fssaiDocUrl = rawFssaiDoc

  const deletedCategories = []

  if (rawLogo && (isBase64Image(rawLogo) || rawLogo instanceof File || rawLogo instanceof Blob || rawLogo.length > 500)) {
    try {
      const meta = await uploadToCloudinaryWithMeta(rawLogo, 'servora_logos', uuid, profileData.logoMeta || {})
      if (meta?.secureUrl) {
        logo = meta.secureUrl
        await recordRestaurantUpload({
          restaurantId: uuid,
          category: 'Logo',
          fileUrl: meta.secureUrl,
          storagePath: meta.storagePath,
          publicId: meta.publicId,
          originalFilename: meta.originalFilename,
          mimeType: meta.mimeType,
          fileSize: meta.fileSize,
          storageProvider: meta.storageProvider,
          replaceExistingActive: true,
        })
      }
    } catch (e) {
      console.warn('Cloudinary logo upload notice:', e)
    }
  } else if (profileData.logo_url === '' || profileData.avatar === '') {
    deletedCategories.push('Logo')
  }

  if (rawCover && (isBase64Image(rawCover) || rawCover instanceof File || rawCover instanceof Blob || rawCover.length > 500)) {
    try {
      const meta = await uploadToCloudinaryWithMeta(rawCover, 'servora_covers', uuid, profileData.coverMeta || {})
      if (meta?.secureUrl) {
        cover = meta.secureUrl
        await recordRestaurantUpload({
          restaurantId: uuid,
          category: 'Cover Banner',
          fileUrl: meta.secureUrl,
          storagePath: meta.storagePath,
          publicId: meta.publicId,
          originalFilename: meta.originalFilename,
          mimeType: meta.mimeType,
          fileSize: meta.fileSize,
          storageProvider: meta.storageProvider,
          replaceExistingActive: true,
        })
      }
    } catch (e) {
      console.warn('Cloudinary cover upload notice:', e)
    }
  } else if (profileData.cover_url === '' || profileData.cover === '') {
    deletedCategories.push('Cover Banner')
  }

  const isNewFssaiUpload = Boolean(
    rawFssaiDoc &&
    !parsePrivateStorageRef(rawFssaiDoc) &&
    (rawFssaiDoc instanceof File || rawFssaiDoc instanceof Blob || String(rawFssaiDoc).startsWith('data:'))
  )

  let newFssaiUpload = null
  if (isNewFssaiUpload) {
    newFssaiUpload = await uploadPrivateDocument({
      fileOrBase64: rawFssaiDoc,
      bucket: PRIVATE_BUCKETS.LEGAL,
      restaurantId: uuid,
      category: 'FSSAI Document',
      originalFilename: profileData.fssaiDocMeta?.originalFilename || '',
      mimeType: profileData.fssaiDocMeta?.mimeType || '',
      fileSize: profileData.fssaiDocMeta?.fileSize || 0,
    })
    if (newFssaiUpload?.storageRef) {
      fssaiDocUrl = newFssaiUpload.storageRef
    }
  } else if (rawFssaiDoc === '') {
    deletedCategories.push('FSSAI Document')
  }

  // 2. Instant tenant-scoped local persistence & cache (never global unscoped keys)
  try {
    if (logo) {
      localStorage.setItem(`servora_restaurant_logo_${uuid}`, logo)
      localStorage.setItem(`servora_restaurant_logo_${restaurantId}`, logo)
    }
    if (cover) {
      localStorage.setItem(`servora_restaurant_cover_${uuid}`, cover)
      localStorage.setItem(`servora_restaurant_cover_${restaurantId}`, cover)
    }
    if (name) {
      localStorage.setItem(`servora_restaurant_name_${uuid}`, name)
    }
  } catch {
    // ignore storage quota errors
  }

  // 3. Instant Cross-Tab Broadcast via BroadcastChannel
  try {
    if (typeof window !== 'undefined' && window.BroadcastChannel) {
      const bc = new BroadcastChannel('servora_profile_sync')
      bc.postMessage({
        restaurantId: uuid,
        slugId: restaurantId,
        business_name: name,
        logo_url: logo,
        cover_url: cover,
        timestamp: Date.now()
      })
      bc.close()
    }
  } catch {
    // ignore BroadcastChannel unavailability
  }

  // 4. Dispatch in current window
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('restaurantProfileUpdated', {
      detail: {
        restaurantId: uuid,
        business_name: name,
        logo_url: logo,
        cover_url: cover
      }
    }))
  }

  // 5. Update Supabase Cloud Database (Only clean CDN URLs, never multi-MB base64)
  const cleanGstin = profileData.gstin !== undefined
    ? String(profileData.gstin || '').trim().toUpperCase()
    : undefined

  if (cleanGstin !== undefined) {
    try {
      if (cleanGstin) localStorage.setItem(`servora_restaurant_gstin_${uuid}`, cleanGstin)
      else localStorage.removeItem(`servora_restaurant_gstin_${uuid}`)
    } catch {
      // ignore storage quota issue
    }
  }

  const cleanFssai = profileData.fssai_number !== undefined
    ? String(profileData.fssai_number || '').trim().toUpperCase()
    : undefined

  const updatePayload = {
    business_name: name || undefined,
    address: profileData.address,
    phone: profileData.phone,
    description: profileData.description,
    ...(profileData.owner_name !== undefined ? { owner_name: String(profileData.owner_name || '').trim() } : {}),
    ...(profileData.restaurant_type !== undefined ? { restaurant_type: String(profileData.restaurant_type || '').trim() } : {}),
    ...(profileData.city !== undefined ? { city: String(profileData.city || '').trim() } : {}),
    ...(profileData.state !== undefined ? { state: String(profileData.state || '').trim() } : {}),
    ...(profileData.pin_code !== undefined ? { pin_code: String(profileData.pin_code || '').trim() } : {}),
    ...(cleanFssai !== undefined ? { fssai_number: cleanFssai } : {}),
    ...(fssaiDocUrl !== undefined && !isBase64Image(fssaiDocUrl) ? { fssai_doc_url: fssaiDocUrl } : {}),
    ...(cleanGstin !== undefined ? { gstin: cleanGstin } : {}),
    updated_at: new Date().toISOString(),
  }

  if (logo && !isBase64Image(logo)) {
    updatePayload.logo_url = logo
  }
  if (cover && !isBase64Image(cover)) {
    updatePayload.cover_url = cover
  }

  let { data, error } = await supabase
    .from('restaurants')
    .update(updatePayload)
    .eq('id', uuid)
    .select('*')
    .maybeSingle()

  // Graceful compatibility if `restaurant_type` or additive columns are not in PostgREST schema cache
  if (error && /PGRST204|Could not find the .* column|column .* does not exist|gstin|owner_name|fssai|pin_code|restaurant_type/i.test(String(error.message || '') + String(error.code || ''))) {
    const { restaurant_type: _rt, ...withoutTypePayload } = updatePayload
    let retry = await supabase
      .from('restaurants')
      .update(withoutTypePayload)
      .eq('id', uuid)
      .select('*')
      .maybeSingle()

    if (retry.error && /PGRST204|Could not find the .* column|column .* does not exist/i.test(String(retry.error.message || '') + String(retry.error.code || ''))) {
      const fallbackPayload = {
        business_name: updatePayload.business_name,
        address: updatePayload.address,
        phone: updatePayload.phone,
        description: updatePayload.description,
        updated_at: updatePayload.updated_at,
        ...(updatePayload.logo_url ? { logo_url: updatePayload.logo_url } : {}),
        ...(updatePayload.cover_url ? { cover_url: updatePayload.cover_url } : {}),
      }
      retry = await supabase
        .from('restaurants')
        .update(fallbackPayload)
        .eq('id', uuid)
        .select('*')
        .maybeSingle()
    }
    data = retry.data
    error = retry.error
  }

  if (error) {
    if (newFssaiUpload) {
      await cleanupOrphanedUpload({
        bucket: newFssaiUpload.bucket,
        storagePath: newFssaiUpload.storagePath,
        restaurantId: uuid,
        category: 'FSSAI Document',
        storageRef: newFssaiUpload.storageRef,
      })
    }
    throw new Error(error.message || 'Failed to update restaurant profile in database.')
  }

  if (newFssaiUpload) {
    const replaceRes = await markPreviousUploadsReplaced({
      restaurantId: uuid,
      category: 'FSSAI Document',
      excludeUploadId: newFssaiUpload.uploadId,
      excludeFileUrl: newFssaiUpload.storageRef,
      createdBefore: newFssaiUpload.createdAt,
    })
    if (!replaceRes.ok) {
      console.warn('[RestaurantService] Previous FSSAI metadata replacement notice:', replaceRes.error)
    }
  }

  for (const cat of deletedCategories) {
    await markRestaurantUploadDeleted({ restaurantId: uuid, category: cat })
  }

  clearPublicProfileCache(uuid)

  return data || {
    id: uuid,
    business_name: name,
    address: profileData.address,
    phone: profileData.phone,
    ...(cleanGstin !== undefined ? { gstin: cleanGstin } : {}),
    logo_url: logo,
    cover_url: cover
  }
}

/** Find a restaurant profile by email (Legacy Bridge) */
export const getRestaurantByEmail = async (email) => {
  if (!email || !email.includes('@')) return null
  const { data } = await supabase
    .from('restaurants')
    .select('id')
    .eq('email', email.toLowerCase())
    .maybeSingle()
  return data
}

/** Get public restaurant profile for customer menu (no merchant PII) */
export const getRestaurantProfile = async (restaurantId) => {
  const isUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)
  if (!restaurantId) return null

  if (restaurantId === 'demo-merchant' || restaurantId === 'demo') {
    return {
      id: 'demo-merchant',
      business_name: 'Servora Demo Kitchen',
      name: 'Servora Demo Kitchen',
      description: 'Multi-Cuisine • Gourmet Dining',
      cuisine: 'Multi-Cuisine',
      logo_url: '',
      cover_url: '',
      status: 'Active',
    }
  }

  let validId = isUUID(restaurantId) ? restaurantId : await ensureValidRestaurantUUID(restaurantId)

  try {
    const hasSession = await hasAuthenticatedSession()

    if (!hasSession && validId && isUUID(validId)) {
      const cacheKey = String(validId)
      const cached = publicProfileCache.get(cacheKey)
      if (cached && cached.expiresAt > Date.now()) {
        return cached.value
      }

      const { data: rpcRows } = await supabase.rpc('get_public_restaurant_profile', { p_restaurant_id: validId })
      const row = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows
      const formatted = formatPublicRestaurantProfile(row)
      if (formatted) {
        publicProfileCache.set(cacheKey, {
          value: formatted,
          expiresAt: Date.now() + PUBLIC_PROFILE_CACHE_TTL_MS,
        })
        return formatted
      }
      return null
    }

    let q = supabase.from('restaurants').select('id, business_name, description, logo_url, cover_url, status')
    if (validId && isUUID(validId)) {
      q = q.eq('id', validId).maybeSingle()
    } else if (typeof restaurantId === 'string' && restaurantId.includes('@')) {
      q = q.eq('email', restaurantId.toLowerCase()).maybeSingle()
    } else {
      return null
    }

    const { data, error } = await q
    if (!error && data) {
      return formatPublicRestaurantProfile(data)
    }

    // Fallback to narrow public RPC when hardened RLS restricts direct table SELECT for guests
    if (validId && isUUID(validId)) {
      const { data: rpcRows } = await supabase.rpc('get_public_restaurant_profile', { p_restaurant_id: validId })
      const row = Array.isArray(rpcRows) ? rpcRows[0] : rpcRows
      const formatted = formatPublicRestaurantProfile(row)
      if (formatted) {
        return formatted
      }
    }
  } catch (e) {
    console.warn('Error in getRestaurantProfile:', e)
  }

  return null
}

/**
 * Fetch merchant's default UPI ID from Supabase `payment_methods` table.
 * Falls back to localStorage only for demo mode or offline resilience.
 */
export const getMerchantUpi = async (restaurantId) => {
  if (!restaurantId) return ''
  if (restaurantId === 'demo-merchant' || restaurantId === 'demo' || restaurantId === 'guest') {
    try {
      return localStorage.getItem(`servora_merchant_upi_${restaurantId}`) || ''
    } catch {
      return ''
    }
  }
  try {
    const uuid = await ensureValidRestaurantUUID(restaurantId)
    if (!uuid || !supabase) return ''
    const { data, error } = await supabase
      .from('payment_methods')
      .select('details')
      .eq('restaurant_id', uuid)
      .eq('type', 'UPI')
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (!error && data?.details?.upi_id) {
      const dbUpi = String(data.details.upi_id).trim()
      try {
        localStorage.setItem(`servora_merchant_upi_${restaurantId}`, dbUpi)
      } catch {}
      return dbUpi
    }
    return ''
  } catch {
    try {
      return localStorage.getItem(`servora_merchant_upi_${restaurantId}`) || ''
    } catch {
      return ''
    }
  }
}

/**
 * Persist merchant's default UPI ID to Supabase `payment_methods` table (RLS-enforced).
 */
export const saveMerchantUpiToDb = async (restaurantId, upiId) => {
  const cleanUpi = String(upiId || '').trim()
  if (!cleanUpi) throw new Error('UPI ID cannot be empty')
  try {
    localStorage.setItem(`servora_merchant_upi_${restaurantId || 'default'}`, cleanUpi)
  } catch {}

  if (!restaurantId || restaurantId === 'demo-merchant' || restaurantId === 'demo' || restaurantId === 'guest') {
    return { upi_id: cleanUpi, localOnly: true }
  }

  const uuid = await ensureValidRestaurantUUID(restaurantId)
  if (!uuid) throw new Error('Could not resolve restaurant UUID for UPI update.')
  await assertMerchantOperational(uuid)

  const { data: existing } = await supabase
    .from('payment_methods')
    .select('id')
    .eq('restaurant_id', uuid)
    .eq('type', 'UPI')
    .limit(1)
    .maybeSingle()

  if (existing?.id) {
    const { error } = await supabase
      .from('payment_methods')
      .update({
        details: { upi_id: cleanUpi },
        is_default: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', existing.id)
      .eq('restaurant_id', uuid)
    if (error) throw error
  } else {
    const { error } = await supabase
      .from('payment_methods')
      .insert({
        restaurant_id: uuid,
        type: 'UPI',
        details: { upi_id: cleanUpi },
        is_default: true,
        updated_at: new Date().toISOString()
      })
    if (error) throw error
  }
  return { upi_id: cleanUpi, localOnly: false }
}

export const getCachedRestaurantId = () => {
  return sessionStorage.getItem('servora_restaurant_id') || null
}

/** Resolves a valid PostgreSQL UUID strictly for exact restaurant identifier (never auto-creates or switches tenants) */
export const ensureValidRestaurantUUID = async (restaurantId) => {
  const isUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str)

  if (!restaurantId || typeof restaurantId !== 'string') return null
  if (isUUID(restaurantId)) return restaurantId
  if (restaurantId === 'demo-merchant' || restaurantId === 'demo') return null

  const cached = sessionStorage.getItem(`servora_uuid_${restaurantId}`)
  if (cached && isUUID(cached)) return cached

  if (restaurantId.includes('@')) {
    const cleanEmail = restaurantId.toLowerCase()
    const { data, error } = await supabase
      .from('restaurants')
      .select('id')
      .eq('email', cleanEmail)
      .maybeSingle()

    if (!error && data?.id) {
      sessionStorage.setItem(`servora_uuid_${restaurantId}`, data.id)
      return data.id
    }
  }

  return null
}
