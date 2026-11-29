/**
 * SERVORA — Real-Time Platform Admin Data Engine
 * 100% Dynamic data directly from Supabase DB tables:
 * - restaurants
 * - subscriptions
 * - payment_verifications
 */
import { supabase } from './supabase'
import { verifyAdminSession } from './adminAuth'
import { sendPurchaseSummaryEmail } from '@/services/email.service'
import { parsePrivateStorageRef } from '@/services/privateStorage.service'

export const getAdminPlatformData = async () => {
  let dbRestaurants = []
  let dbSubscriptions = []
  let dbVerifications = []

  // 1. Fetch from Supabase DB
  try {
    const { data: rData } = await supabase.from('restaurants').select('*').order('created_at', { ascending: false })
    if (rData) dbRestaurants = rData
  } catch (e) {
    console.warn('Admin restaurants fetch notice:', e)
  }

  try {
    const { data: sData } = await supabase.from('subscriptions').select('*').order('created_at', { ascending: false })
    if (sData) dbSubscriptions = sData
  } catch (e) {
    console.warn('Admin subscriptions fetch notice:', e)
  }

  try {
    const { data: vData } = await supabase.from('payment_verifications').select('*').order('created_at', { ascending: false })
    if (vData) dbVerifications = vData
  } catch (e) {
    console.warn('Admin verifications fetch notice:', e)
  }

  // 2. Build Deduplicated Pending Verifications List
  const pendingItems = []
  const seenKeys = new Set()

  // Track all approved identifiers so they NEVER appear in pending
  const approvedUtrs = new Set()
  const approvedRestIds = new Set()
  const approvedEmails = new Set()

  dbVerifications.forEach(v => {
    const st = (v.status || '').toUpperCase()
    if (st === 'APPROVED' || st === 'ACTIVE') {
      if (v.utr_number && v.utr_number !== 'N/A') approvedUtrs.add(v.utr_number.trim())
      if (v.restaurant_id) approvedRestIds.add(v.restaurant_id.trim())
      if (v.email) approvedEmails.add(v.email.trim().toLowerCase())
    }
  })

  dbSubscriptions.forEach(s => {
    const st = (s.status || '').toUpperCase()
    if (st === 'ACTIVE' || st === 'APPROVED') {
      if (s.restaurant_id) approvedRestIds.add(s.restaurant_id.trim())
      if (s.utr_number && s.utr_number !== 'N/A') approvedUtrs.add(s.utr_number.trim())
    }
  })

  // From DB verifications
  dbVerifications.forEach(v => {
    const st = (v.status || '').toUpperCase()
    if (st === 'PENDING_APPROVAL' || st === 'PENDING' || st === 'PENDING_PAYMENT') {
      const rest = dbRestaurants.find(r => r.id === v.restaurant_id || (r.email && v.email && r.email.toLowerCase() === v.email.toLowerCase()))
      const restId = v.restaurant_id || rest?.id || v.email
      const cleanUtr = (v.utr_number || '').trim()
      const cleanEmail = (v.email || rest?.email || '').trim().toLowerCase()

      // If already approved anywhere, skip
      if (cleanUtr && approvedUtrs.has(cleanUtr)) return
      if (restId && approvedRestIds.has(restId)) return
      if (cleanEmail && approvedEmails.has(cleanEmail)) return

      // Primary deduplication key
      const key = cleanUtr && cleanUtr !== 'N/A' 
        ? `utr:${cleanUtr}` 
        : restId 
          ? `rest:${restId}` 
          : `email:${cleanEmail}`

      if (!seenKeys.has(key)) {
        seenKeys.add(key)
        if (cleanEmail) seenKeys.add(`email:${cleanEmail}`)
        if (restId) seenKeys.add(`rest:${restId}`)
        if (cleanUtr && cleanUtr !== 'N/A') seenKeys.add(`utr:${cleanUtr}`)

        pendingItems.push({
          id: v.id,
          restaurantId: restId,
          merchant: rest?.business_name || v.merchant_name || 'Merchant Node',
          email: v.email || rest?.email || 'N/A',
          plan: (v.plan_name || 'PRO').toUpperCase(),
          amount: parseInt(v.amount || 2499),
          utr: v.utr_number || 'N/A',
          paymentProofUrl: v.payment_proof_url || '',
          createdAt: new Date(v.created_at || Date.now()).toLocaleString()
        })
      }
    }
  })

  // From Subscriptions table (if any pending sub not already in pendingItems)
  dbSubscriptions.forEach(s => {
    const st = (s.status || '').toUpperCase()
    if (st === 'PENDING_APPROVAL' || st === 'PENDING_PAYMENT' || st === 'PENDING') {
      const rest = dbRestaurants.find(r => r.id === s.restaurant_id)
      const restId = s.restaurant_id
      const cleanUtr = (s.utr_number || '').trim()
      const cleanEmail = (rest?.email || '').trim().toLowerCase()

      // If already approved anywhere, skip
      if (cleanUtr && approvedUtrs.has(cleanUtr)) return
      if (restId && approvedRestIds.has(restId)) return
      if (cleanEmail && approvedEmails.has(cleanEmail)) return

      const key = cleanUtr && cleanUtr !== 'N/A' 
        ? `utr:${cleanUtr}` 
        : restId 
          ? `rest:${restId}` 
          : `email:${cleanEmail}`

      if (!seenKeys.has(key) && !seenKeys.has(`rest:${restId}`) && (!cleanEmail || !seenKeys.has(`email:${cleanEmail}`))) {
        seenKeys.add(key)
        if (cleanEmail) seenKeys.add(`email:${cleanEmail}`)
        if (restId) seenKeys.add(`rest:${restId}`)
        if (cleanUtr && cleanUtr !== 'N/A') seenKeys.add(`utr:${cleanUtr}`)

        pendingItems.push({
          id: `sub-${s.id || s.restaurant_id}`,
          restaurantId: s.restaurant_id,
          merchant: rest?.business_name || 'Merchant Node',
          email: rest?.email || s.restaurant_id || 'N/A',
          plan: (s.plan_name || 'PRO').toUpperCase(),
          amount: parseInt(s.price || 2499),
          utr: s.utr_number || 'N/A',
          createdAt: new Date(s.start_date || s.created_at || Date.now()).toLocaleString()
        })
      }
    }
  })

  return {
    restaurants: dbRestaurants,
    subscriptions: dbSubscriptions,
    pendingVerifications: pendingItems
  }
}

export const recordNewMerchant = async (restaurantObj) => {
  try {
    await supabase.from('restaurants').upsert(restaurantObj, { onConflict: 'id' })
    window.dispatchEvent(new Event('platformConfigUpdated'))
  } catch (e) {
    console.warn('recordNewMerchant notice:', e)
  }
}

export const recordPendingPayment = async (paymentObj) => {
  const cleanUtr = (paymentObj.utrNumber || '').trim().toUpperCase()
  const cleanEmail = (paymentObj.merchantEmail || '').trim().toLowerCase()

  const basePayload = {
    restaurant_id: paymentObj.restaurantId,
    merchant_name: paymentObj.merchantName,
    email: cleanEmail,
    plan_name: paymentObj.planName,
    amount: paymentObj.amount,
    utr_number: cleanUtr,
    status: 'PENDING_APPROVAL',
    created_at: new Date().toISOString()
  }

  // Insert a fresh PENDING_APPROVAL row (non-admin merchants cannot UPDATE under RLS)
  let { error: pvError } = await supabase.from('payment_verifications').insert({
    ...basePayload,
    ...(paymentObj.paymentProofUrl ? { payment_proof_url: paymentObj.paymentProofUrl } : {})
  })

  if (pvError && String(pvError.message || '').toLowerCase().includes('payment_proof_url')) {
    const retry = await supabase.from('payment_verifications').insert(basePayload)
    pvError = retry.error
  }

  if (pvError) {
    throw pvError
  }

  // Insert admin notification record (non-fatal if restricted)
  try {
    await supabase.from('notifications').insert({
      restaurant_id: paymentObj.restaurantId,
      title: '💳 UTR Payment Verification Needed',
      message: `${paymentObj.merchantName} submitted UTR #${cleanUtr} for ${paymentObj.planName} (₹${paymentObj.amount})`,
      type: 'payment_verification',
      is_read: false,
      created_at: new Date().toISOString()
    })
  } catch {
    // non-fatal notification note
  }

  // Broadcast across windows & tabs
  window.dispatchEvent(new Event('platformConfigUpdated'))
  try {
    localStorage.setItem('servora_admin_payment_alert', JSON.stringify({
      id: Date.now(),
      merchant: paymentObj.merchantName,
      email: cleanEmail,
      utr: cleanUtr,
      plan: paymentObj.planName,
      amount: paymentObj.amount,
      time: Date.now()
    }))
  } catch {
    // ignore storage quota error
  }
}

export const approveMerchantPayment = async (item) => {
  const now = new Date()
  let daysToGrant = item.daysToGrant
  if (!daysToGrant) {
    const pName = (item.plan || item.planName || '').toLowerCase()
    if (pName.includes('month') && !pName.includes('3') && !pName.includes('6')) {
      daysToGrant = 30
    } else if (pName.includes('year') || pName.includes('annual')) {
      daysToGrant = 365
    } else if (pName.includes('6 month') || pName.includes('semi')) {
      daysToGrant = 180
    } else {
      daysToGrant = 90
    }
  }
  const endDate = new Date(now.getTime() + daysToGrant * 24 * 60 * 60 * 1000).toISOString()

  try {
    const cleanUtr = item.utr && item.utr !== 'N/A' ? item.utr.trim() : ''
    let effectiveRestId = item.restaurantId
    let isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(effectiveRestId)

    // If restaurantId is not a UUID, try to resolve it from email
    if (!isUUID && item.email && item.email.includes('@')) {
      const { data: rest } = await supabase
        .from('restaurants')
        .select('id')
        .eq('email', item.email.toLowerCase())
        .maybeSingle()
      if (rest?.id) {
        effectiveRestId = rest.id
        isUUID = true
      }
    }

    // 1. Update/Insert Subscriptions table (Safe check without relying on non-existent unique constraint)
    if (effectiveRestId) {
      const { data: existingSubs } = await supabase
        .from('subscriptions')
        .select('id')
        .eq('restaurant_id', effectiveRestId)

      if (existingSubs && existingSubs.length > 0) {
        await supabase
          .from('subscriptions')
          .update({
            status: 'Active',
            plan_name: item.plan || 'PRO',
            price: item.amount || 2499,
            start_date: now.toISOString(),
            end_date: endDate,
            utr_number: cleanUtr
          })
          .eq('restaurant_id', effectiveRestId)
      } else {
        await supabase
          .from('subscriptions')
          .insert({
            restaurant_id: effectiveRestId,
            plan_name: item.plan || 'PRO',
            price: item.amount || 2499,
            status: 'Active',
            start_date: now.toISOString(),
            end_date: endDate,
            utr_number: cleanUtr
          })
      }
    }

    // Also update any subscription row matching this UTR
    if (cleanUtr) {
      await supabase
        .from('subscriptions')
        .update({
          status: 'Active',
          start_date: now.toISOString(),
          end_date: endDate
        })
        .eq('utr_number', cleanUtr)
    }

    // 2. Mark ALL matching payment_verifications rows as APPROVED
    if (cleanUtr) {
      await supabase.from('payment_verifications').update({ 
        status: 'APPROVED', 
        approved_at: now.toISOString() 
      }).eq('utr_number', cleanUtr)
    }

    if (effectiveRestId) {
      await supabase.from('payment_verifications').update({ 
        status: 'APPROVED', 
        approved_at: now.toISOString() 
      }).eq('restaurant_id', effectiveRestId)
    }

    if (item.email && item.email.includes('@')) {
      await supabase.from('payment_verifications').update({ 
        status: 'APPROVED', 
        approved_at: now.toISOString() 
      }).eq('email', item.email.toLowerCase())
    }

    if (item.id && !item.id.toString().startsWith('sub-')) {
      await supabase.from('payment_verifications').update({ 
        status: 'APPROVED', 
        approved_at: now.toISOString() 
      }).eq('id', item.id)
    }

    // 3. Mark restaurant status as 'Active'
    if (effectiveRestId && isUUID) {
      await supabase.from('restaurants').update({ status: 'Active' }).eq('id', effectiveRestId)
    }

    // 4. Automatically dispatch Purchase Summary & PDF Tax Invoice to merchant email
    const targetEmail = item.email || (item.merchantEmail && item.merchantEmail.includes('@') ? item.merchantEmail : null)
    if (targetEmail) {
      try {
        await sendPurchaseSummaryEmail({
          email: targetEmail,
          merchantName: item.merchant || 'Servora Merchant',
          planName: item.plan || 'PRO',
          amount: item.amount || 2499,
          utrNumber: cleanUtr || 'N/A',
          startDate: now.toISOString(),
          endDate: endDate,
          restaurantId: effectiveRestId
        })
      } catch (mailErr) {
        console.warn('[AdminDataService] Purchase summary email note:', mailErr.message)
      }
    }

    window.dispatchEvent(new Event('platformConfigUpdated'))
  } catch (e) {
    console.error('approveMerchantPayment error:', e)
  }
}


const inferMimeFromUrl = (url = '') => {
  const clean = String(url).split('?')[0].toLowerCase()
  if (clean.endsWith('.pdf')) return 'application/pdf'
  if (clean.endsWith('.png')) return 'image/png'
  if (clean.endsWith('.webp')) return 'image/webp'
  if (clean.endsWith('.avif')) return 'image/avif'
  if (clean.endsWith('.jpg') || clean.endsWith('.jpeg')) return 'image/jpeg'
  if (clean.startsWith('data:image/')) {
    const match = clean.match(/^data:(image\/[a-z0-9.+-]+);/)
    return match ? match[1] : 'image/png'
  }
  return 'image/*'
}

const extractStorageInfo = (url = '', fallbackFolder = 'servora_uploads') => {
  if (!url || typeof url !== 'string') {
    return { filename: 'Unavailable', storagePath: 'N/A', isValidUrl: false }
  }
  if (url.startsWith('data:image/')) {
    return { filename: 'inline-image-asset', storagePath: `${fallbackFolder}/inline`, isValidUrl: true }
  }
  try {
    const parsed = new URL(url)
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      return { filename: 'Unsupported URL', storagePath: 'N/A', isValidUrl: false }
    }
    const parts = parsed.pathname.split('/').filter(Boolean)
    const filename = parts[parts.length - 1] || 'asset'
    const uploadIdx = parts.indexOf('upload')
    const pathParts = uploadIdx >= 0 ? parts.slice(uploadIdx + 1).filter((p) => !/^v\d+$/.test(p)) : parts
    return {
      filename: decodeURIComponent(filename),
      storagePath: pathParts.join('/') || fallbackFolder,
      isValidUrl: true,
    }
  } catch {
    return { filename: 'Invalid URL', storagePath: 'N/A', isValidUrl: false }
  }
}

export const computeRestaurantOnboarding = (restaurant, subscriptions = []) => {
  const hasPhone = Boolean(restaurant?.phone && String(restaurant.phone).trim() && restaurant.phone !== '+91 98765 43210')
  const hasAddress = Boolean(restaurant?.address && String(restaurant.address).trim() && restaurant.address !== 'Main Square Mall, Floor 2')
  const hasLogo = Boolean(restaurant?.logo_url && String(restaurant.logo_url).trim())
  const hasPlan = Array.isArray(subscriptions) && subscriptions.length > 0

  const steps = [
    { key: 'account', label: 'Create Account', isComplete: Boolean(restaurant?.id) },
    { key: 'plan', label: 'Select / Purchase Plan', isComplete: hasPlan },
    { key: 'phone', label: 'Add Phone Number', isComplete: hasPhone },
    { key: 'address', label: 'Set Location Address', isComplete: hasAddress },
    { key: 'logo', label: 'Upload Restaurant Logo', isComplete: hasLogo },
  ]

  const completedCount = steps.filter((s) => s.isComplete).length
  const pct = Math.round((completedCount / steps.length) * 100)
  const missingSteps = steps.filter((s) => !s.isComplete).map((s) => s.label)

  return { steps, completedCount, totalSteps: steps.length, pct, missingSteps }
}

/**
 * Authorized Super Admin loader for a single restaurant's complete profile,
 * legal/GST metadata, onboarding progress, subscription/verification history,
 * and all uploaded assets across Cloudinary/DB tables.
 */
export const getAdminRestaurantDetails = async (restaurantId) => {
  const sessionCheck = await verifyAdminSession()
  if (!sessionCheck.authenticated) {
    throw new Error('Unauthorized: Platform Admin authentication is required.')
  }

  if (!restaurantId) {
    throw new Error('Missing restaurantId.')
  }

  const { data: restaurant, error: restErr } = await supabase
    .from('restaurants')
    .select('*')
    .eq('id', restaurantId)
    .maybeSingle()

  if (restErr) throw restErr
  if (!restaurant) throw new Error('Restaurant record not found.')

  const [gstRes, subsRes, verifsRes, menuRes, qrRes, uploadsRes] = await Promise.all([
    supabase.from('gst_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle(),
    supabase
      .from('subscriptions')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false }),
    supabase
      .from('payment_verifications')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false }),
    supabase
      .from('menu_items')
      .select('id, name, category, photo_url, image_url, created_at')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false }),
    supabase.from('qr_codes').select('id', { count: 'exact', head: true }).eq('restaurant_id', restaurantId),
    supabase
      .from('restaurant_uploads')
      .select('*')
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .then((res) => (res?.error ? { data: [], error: null } : res))
      .catch(() => ({ data: [], error: null })),
  ])

  const gstSettings = gstRes?.data || null
  const subscriptions = subsRes?.data || []
  const verifications = verifsRes?.data || []
  const menuItems = menuRes?.data || []
  const qrCount = qrRes?.count || 0
  const uploadRows = uploadsRes?.data || []

  const VISIBILITY_BY_CATEGORY = {
    Logo: 'public_media',
    'Cover Banner': 'public_media',
    'Menu Item': 'public_media',
    'FSSAI Document': 'private_legal',
    'Payment Proof': 'private_payment_proof',
  }

  const uploadedAssets = []
  const uploadHistory = []
  const seenAssetKeys = new Set()

  const normalizeSafeUrl = (rawUrl) => {
    if (!rawUrl || typeof rawUrl !== 'string') return { url: '', isValidUrl: false, isPrivateStorage: false, storageBucket: '', storagePath: '' }
    const trimmed = rawUrl.trim()
    const privateRef = parsePrivateStorageRef(trimmed)
    if (privateRef) {
      return {
        url: '',
        storageRef: trimmed,
        isValidUrl: true,
        isPrivateStorage: true,
        storageBucket: privateRef.bucket,
        storagePath: privateRef.storagePath,
      }
    }
    if (trimmed.startsWith('data:image/')) return { url: trimmed, isValidUrl: true, isPrivateStorage: false, storageBucket: '', storagePath: '' }
    try {
      const parsed = new URL(trimmed)
      if (['https:', 'http:'].includes(parsed.protocol)) return { url: trimmed, isValidUrl: true, isPrivateStorage: false, storageBucket: '', storagePath: '' }
    } catch {
      // invalid URL
    }
    return { url: '', isValidUrl: false, isPrivateStorage: false, storageBucket: '', storagePath: '' }
  }

  // 1. Authoritative upload metadata rows from restaurant_uploads
  uploadRows.forEach((row) => {
    const safe = normalizeSafeUrl(row.file_url)
    const dedupeKey = `${row.category}:${String(row.file_url || '').trim()}`
    const visibility = row.visibility || VISIBILITY_BY_CATEGORY[row.category] || 'public_media'
    const mimeType = row.mime_type || inferMimeFromUrl(row.file_url)
    const entry = {
      id: row.id || `${row.category}-${uploadHistory.length + 1}`,
      restaurantId: restaurant.id,
      ownerId: row.uploaded_by || restaurant.owner_id || null,
      category: row.category,
      visibility,
      label: row.original_filename || row.category,
      originalFilename: row.original_filename || 'upload',
      mimeType,
      fileSize: Number(row.file_size || 0),
      fileType: mimeType === 'application/pdf' ? 'PDF' : 'Image',
      storageProvider: row.storage_provider || (safe.isPrivateStorage ? 'supabase_storage' : 'cloudinary'),
      storageBucket: row.storage_bucket || safe.storageBucket || '',
      storagePath: row.storage_path || safe.storagePath || row.public_id || 'N/A',
      storageRef: safe.storageRef || '',
      isPrivateStorage: safe.isPrivateStorage,
      publicId: row.public_id || '',
      url: safe.url,
      isValidUrl: safe.isValidUrl,
      uploadedAt: row.created_at || null,
      replacedAt: row.replaced_at || null,
      verificationStatus: row.status || 'active',
      relatedEntityId: row.related_entity_id || '',
    }
    uploadHistory.push(entry)
    if (row.status === 'active' || !row.status) {
      seenAssetKeys.add(dedupeKey)
      uploadedAssets.push(entry)
    }
  })

  const pushAsset = ({ category, label, url, uploadedAt, folder, status = 'Active', relatedEntityId = '' }) => {
    if (!url || typeof url !== 'string' || !url.trim()) return
    const trimmedUrl = url.trim()
    const dedupeKey = `${category}:${trimmedUrl}`
    if (seenAssetKeys.has(dedupeKey)) return
    seenAssetKeys.add(dedupeKey)

    const safe = normalizeSafeUrl(trimmedUrl)
    const { filename, storagePath, isValidUrl } = safe.isPrivateStorage
      ? { filename: safe.storagePath.split('/').pop() || category, storagePath: safe.storagePath, isValidUrl: true }
      : extractStorageInfo(trimmedUrl, folder)
    const mimeType = inferMimeFromUrl(trimmedUrl)
    const entry = {
      id: `${category}-${uploadedAssets.length + 1}`,
      restaurantId: restaurant.id,
      ownerId: restaurant.owner_id || null,
      category,
      visibility: VISIBILITY_BY_CATEGORY[category] || 'public_media',
      label,
      originalFilename: filename,
      mimeType,
      fileSize: 0,
      fileType: mimeType === 'application/pdf' ? 'PDF' : 'Image',
      storageProvider: safe.isPrivateStorage ? 'supabase_storage' : 'cloudinary',
      storageBucket: safe.storageBucket || '',
      storagePath,
      storageRef: safe.storageRef || '',
      isPrivateStorage: safe.isPrivateStorage,
      publicId: '',
      url: safe.isPrivateStorage ? '' : (isValidUrl ? trimmedUrl : ''),
      isValidUrl,
      uploadedAt: uploadedAt || restaurant.created_at || null,
      replacedAt: null,
      verificationStatus: status,
      relatedEntityId,
    }
    uploadedAssets.push(entry)
    uploadHistory.push(entry)
  }

  pushAsset({
    category: 'Logo',
    label: `${restaurant.business_name || 'Restaurant'} Logo`,
    url: restaurant.logo_url,
    uploadedAt: restaurant.updated_at || restaurant.created_at,
    folder: 'servora_logos',
    status: restaurant.status || 'Active',
  })

  pushAsset({
    category: 'Cover Banner',
    label: `${restaurant.business_name || 'Restaurant'} Cover Banner`,
    url: restaurant.cover_url,
    uploadedAt: restaurant.updated_at || restaurant.created_at,
    folder: 'servora_covers',
    status: restaurant.status || 'Active',
  })

  if (restaurant.fssai_doc_url) {
    pushAsset({
      category: 'FSSAI Document',
      label: `${restaurant.business_name || 'Restaurant'} FSSAI Certificate`,
      url: restaurant.fssai_doc_url,
      uploadedAt: restaurant.updated_at || restaurant.created_at,
      folder: 'servora_fssai_docs',
      status: restaurant.status || 'Active',
    })
  }

  menuItems.forEach((item) => {
    const imgUrl = item.photo_url || item.image_url
    if (imgUrl) {
      pushAsset({
        category: 'Menu Item',
        label: item.name || 'Dish Photo',
        url: imgUrl,
        uploadedAt: item.created_at,
        folder: 'servora_menu',
        status: 'Active',
        relatedEntityId: item.id,
      })
    }
  })

  verifications.forEach((v) => {
    if (v.payment_proof_url) {
      pushAsset({
        category: 'Payment Proof',
        label: `UTR #${v.utr_number || 'N/A'} Proof`,
        url: v.payment_proof_url,
        uploadedAt: v.created_at,
        folder: 'servora_payment_proofs',
        status: v.status || 'PENDING_APPROVAL',
        relatedEntityId: v.utr_number || v.id,
      })
    }
  })

  const onboarding = computeRestaurantOnboarding(restaurant, subscriptions)

  return {
    restaurant,
    gstSettings,
    subscriptions,
    verifications,
    menuItemsCount: menuItems.length,
    qrCount,
    uploadedAssets,
    uploadHistory,
    onboarding,
  }
}
