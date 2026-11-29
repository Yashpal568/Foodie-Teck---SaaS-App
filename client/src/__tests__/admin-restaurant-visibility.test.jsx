import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockVerifyAdminSession = vi.fn()
const mockFrom = vi.fn()

vi.mock('../lib/adminAuth', () => ({
  verifyAdminSession: (...args) => mockVerifyAdminSession(...args),
}))

vi.mock('../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: vi.fn(async () => ({ data: { user: { id: 'owner-101' } }, error: null })),
    },
    from: (...args) => mockFrom(...args),
  },
}))

vi.mock('../lib/planService', () => ({
  getAllPlans: vi.fn().mockResolvedValue([]),
  getPlanById: vi.fn().mockResolvedValue(null),
}))

vi.mock('../lib/emailService', () => ({
  sendMerchantPurchaseSummary: vi.fn().mockResolvedValue({ ok: true }),
}))

import {
  getAdminRestaurantDetails,
  computeRestaurantOnboarding,
} from '../lib/adminDataService'
import {
  recordRestaurantUpload,
  markRestaurantUploadDeleted,
  ASSET_VISIBILITY_BY_CATEGORY,
} from '../services/uploadMetadata.service'

function buildTableMock(tableMap) {
  return (table) => {
    const config = tableMap[table] || {}
    const eqCalls = []
    const chain = {
      select: vi.fn(() => chain),
      eq: vi.fn((col, val) => {
        eqCalls.push([col, val])
        if (config.onEq) config.onEq(col, val)
        return chain
      }),
      order: vi.fn(() => Promise.resolve(config.orderResult ?? { data: config.data ?? [], error: null })),
      maybeSingle: vi.fn(() => Promise.resolve(config.maybeSingleResult ?? { data: config.data ?? null, error: null })),
      then: (resolve, reject) =>
        Promise.resolve(config.headResult ?? { data: config.data ?? [], count: config.count ?? 0, error: null }).then(
          resolve,
          reject
        ),
    }
    return chain
  }
}

describe('Admin Restaurant Data & Upload Visibility', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockVerifyAdminSession.mockResolvedValue({ authenticated: true, admin: { id: 'admin-1' } })
  })

  it('denies access when caller is not an authenticated Super Admin', async () => {
    mockVerifyAdminSession.mockResolvedValue({ authenticated: false })

    await expect(getAdminRestaurantDetails('rest-1')).rejects.toThrow(
      'Unauthorized: Platform Admin authentication is required.'
    )
    expect(mockFrom).not.toHaveBeenCalled()
  })

  it('throws when restaurantId is missing', async () => {
    await expect(getAdminRestaurantDetails('')).rejects.toThrow('Missing restaurantId.')
  })

  it('loads complete restaurant profile, legal metadata, subscriptions, verifications, and all 3 upload categories', async () => {
    const eqRecorded = {}
    const recordEq = (table) => (col, val) => {
      eqRecorded[table] = eqRecorded[table] || []
      eqRecorded[table].push([col, val])
    }

    mockFrom.mockImplementation(
      buildTableMock({
        restaurants: {
          onEq: recordEq('restaurants'),
          data: {
            id: 'rest-101',
            owner_id: 'owner-101',
            business_name: 'Spice Villa',
            restaurant_type: 'Fine Dining',
            email: 'owner@spicevilla.in',
            phone: '+91 98111 22334',
            address: '42 MG Road, Bengaluru',
            gstin: '29ABCDE1234F1Z5',
            status: 'Active',
            logo_url: 'https://res.cloudinary.com/demo/image/upload/v1700000000/servora/tenants/rest-101/servora_logos/logo-main.png',
            cover_url: 'https://res.cloudinary.com/demo/image/upload/v1700000001/servora/tenants/rest-101/servora_covers/cover-hero.webp',
            created_at: '2026-10-01T10:00:00Z',
            updated_at: '2026-10-02T12:00:00Z',
          },
        },
        gst_settings: {
          onEq: recordEq('gst_settings'),
          data: {
            restaurant_id: 'rest-101',
            gst_enabled: true,
            gst_number: '29ABCDE1234F1Z5',
            cgst_rate: 2.5,
            sgst_rate: 2.5,
          },
        },
        subscriptions: {
          onEq: recordEq('subscriptions'),
          data: [
            {
              id: 'sub-1',
              restaurant_id: 'rest-101',
              plan_id: 'PLN-PRO',
              plan_name: 'Professional',
              status: 'active',
              amount: 2499,
              created_at: '2026-10-01T11:00:00Z',
            },
          ],
        },
        payment_verifications: {
          onEq: recordEq('payment_verifications'),
          data: [
            {
              id: 'pv-1',
              restaurant_id: 'rest-101',
              utr_number: '123456789012',
              status: 'approved',
              amount: 2499,
              created_at: '2026-10-01T10:30:00Z',
            },
          ],
        },
        menu_items: {
          onEq: recordEq('menu_items'),
          data: [
            {
              id: 'dish-1',
              name: 'Paneer Tikka',
              category: 'Starters',
              photo_url: 'https://res.cloudinary.com/demo/image/upload/v1700000002/servora/tenants/rest-101/menu/paneer.jpg',
              image_url: null,
              created_at: '2026-10-03T09:00:00Z',
            },
            {
              id: 'dish-2-dup',
              name: 'Paneer Tikka Platter',
              category: 'Starters',
              photo_url: 'https://res.cloudinary.com/demo/image/upload/v1700000002/servora/tenants/rest-101/menu/paneer.jpg',
              image_url: null,
              created_at: '2026-10-03T09:05:00Z',
            },
          ],
        },
        qr_codes: {
          onEq: recordEq('qr_codes'),
          count: 14,
        },
      })
    )

    const details = await getAdminRestaurantDetails('rest-101')

    expect(details.restaurant.business_name).toBe('Spice Villa')
    expect(details.restaurant.email).toBe('owner@spicevilla.in')
    expect(details.gstSettings.gst_number).toBe('29ABCDE1234F1Z5')
    expect(details.subscriptions).toHaveLength(1)
    expect(details.verifications).toHaveLength(1)
    expect(details.menuItemsCount).toBe(2)
    expect(details.qrCount).toBe(14)
    expect(details.onboarding.pct).toBe(100)
    expect(details.onboarding.missingSteps).toEqual([])

    // Tenant isolation checks across all queried tables
    expect(eqRecorded.restaurants).toEqual([['id', 'rest-101']])
    expect(eqRecorded.gst_settings).toEqual([['restaurant_id', 'rest-101']])
    expect(eqRecorded.subscriptions).toEqual([['restaurant_id', 'rest-101']])
    expect(eqRecorded.payment_verifications).toEqual([['restaurant_id', 'rest-101']])
    expect(eqRecorded.menu_items).toEqual([['restaurant_id', 'rest-101']])
    expect(eqRecorded.qr_codes).toEqual([['restaurant_id', 'rest-101']])

    // All 3 upload categories exposed and duplicate menu URL deduplicated
    expect(details.uploadedAssets).toHaveLength(3)
    const categories = details.uploadedAssets.map((a) => a.category)
    expect(categories).toEqual(['Logo', 'Cover Banner', 'Menu Item'])

    const [logo, cover, menu] = details.uploadedAssets
    expect(logo).toMatchObject({
      restaurantId: 'rest-101',
      ownerId: 'owner-101',
      originalFilename: 'logo-main.png',
      mimeType: 'image/png',
      storagePath: 'servora/tenants/rest-101/servora_logos/logo-main.png',
      isValidUrl: true,
    })
    expect(cover).toMatchObject({
      originalFilename: 'cover-hero.webp',
      mimeType: 'image/webp',
      isValidUrl: true,
    })
    expect(menu).toMatchObject({
      originalFilename: 'paneer.jpg',
      mimeType: 'image/jpeg',
      isValidUrl: true,
    })
  })

  it('handles newly registered restaurant with missing/deleted/invalid assets safely', async () => {
    mockFrom.mockImplementation(
      buildTableMock({
        restaurants: {
          data: {
            id: 'rest-new',
            owner_id: 'owner-new',
            business_name: 'Fresh Cafe',
            email: 'new@freshcafe.in',
            phone: '+91 98765 43210', // default placeholder should count as incomplete
            address: 'Main Square Mall, Floor 2', // default placeholder should count as incomplete
            logo_url: null,
            cover_url: 'javascript:alert(1)', // unsafe/invalid URL must be neutralized
            status: 'Pending',
            created_at: '2026-11-29T10:00:00Z',
          },
        },
        gst_settings: { data: null },
        subscriptions: { data: [] },
        payment_verifications: { data: [] },
        menu_items: {
          data: [
            {
              id: 'dish-empty',
              name: 'No Photo Dish',
              photo_url: '',
              image_url: null,
              created_at: '2026-11-29T10:01:00Z',
            },
          ],
        },
        qr_codes: { count: 0 },
      })
    )

    const details = await getAdminRestaurantDetails('rest-new')

    expect(details.onboarding.pct).toBe(20)
    expect(details.onboarding.missingSteps).toEqual([
      'Select / Purchase Plan',
      'Add Phone Number',
      'Set Location Address',
      'Upload Restaurant Logo',
    ])

    // Null logo omitted, empty dish photo omitted, invalid cover URL neutralized
    expect(details.uploadedAssets).toHaveLength(1)
    expect(details.uploadedAssets[0]).toMatchObject({
      category: 'Cover Banner',
      originalFilename: 'Unsupported URL',
      url: '',
      isValidUrl: false,
    })
  })

  it('reflects replaced logo URL when restaurant updates its profile', async () => {
    const result = computeRestaurantOnboarding(
      {
        id: 'rest-2',
        phone: '+91 99999 88888',
        address: '10 Park Street, Kolkata',
        logo_url: 'https://res.cloudinary.com/demo/image/upload/v2/servora/tenants/rest-2/servora_logos/new-logo.avif',
      },
      [{ id: 'sub-1' }]
    )

    expect(result.completedCount).toBe(5)
    expect(result.pct).toBe(100)
  })

  it('exposes Phase 2 owner, split address, FSSAI, payment proof, security classification, and replacement history', async () => {
    const eqRecorded = {}
    const recordEq = (table) => (col, val) => {
      eqRecorded[table] = eqRecorded[table] || []
      eqRecorded[table].push([col, val])
    }

    mockFrom.mockImplementation(
      buildTableMock({
        restaurants: {
          onEq: recordEq('restaurants'),
          data: {
            id: 'rest-202',
            owner_id: 'owner-202',
            owner_name: 'Vikram Mehta',
            business_name: 'Royal Tandoor',
            restaurant_type: 'Fine Dining',
            email: 'vikram@royaltandoor.in',
            phone: '+91 98222 33445',
            address: '18 Residency Road',
            city: 'Bengaluru',
            state: 'Karnataka',
            pin_code: '560025',
            gstin: '29AABCR1234F1Z2',
            fssai_number: '11223344556677',
            fssai_doc_url: 'https://res.cloudinary.com/demo/image/upload/v1/servora/tenants/rest-202/servora_fssai_docs/fssai.png',
            status: 'Active',
            logo_url: 'https://res.cloudinary.com/demo/image/upload/v2/servora/tenants/rest-202/servora_logos/logo-v2.png',
            cover_url: null,
            created_at: '2026-11-01T10:00:00Z',
          },
        },
        gst_settings: { onEq: recordEq('gst_settings'), data: null },
        subscriptions: { onEq: recordEq('subscriptions'), data: [] },
        payment_verifications: {
          onEq: recordEq('payment_verifications'),
          data: [
            {
              id: 'pv-202',
              restaurant_id: 'rest-202',
              utr_number: '998877665544',
              payment_proof_url: 'https://res.cloudinary.com/demo/image/upload/v1/servora/tenants/rest-202/servora_payment_proofs/upi-proof.jpg',
              status: 'PENDING_APPROVAL',
              amount: 999,
              created_at: '2026-11-29T09:00:00Z',
            },
          ],
        },
        menu_items: { onEq: recordEq('menu_items'), data: [] },
        qr_codes: { onEq: recordEq('qr_codes'), count: 8 },
        restaurant_uploads: {
          onEq: recordEq('restaurant_uploads'),
          data: [
            {
              id: 'up-logo-v2',
              restaurant_id: 'rest-202',
              uploaded_by: 'owner-202',
              category: 'Logo',
              visibility: 'public_media',
              storage_provider: 'cloudinary',
              storage_path: 'servora/tenants/rest-202/servora_logos/logo-v2',
              file_url: 'https://res.cloudinary.com/demo/image/upload/v2/servora/tenants/rest-202/servora_logos/logo-v2.png',
              original_filename: 'royal-logo-v2.png',
              mime_type: 'image/png',
              file_size: 48210,
              status: 'active',
              created_at: '2026-11-29T08:00:00Z',
            },
            {
              id: 'up-logo-v1',
              restaurant_id: 'rest-202',
              uploaded_by: 'owner-202',
              category: 'Logo',
              visibility: 'public_media',
              storage_provider: 'cloudinary',
              storage_path: 'servora/tenants/rest-202/servora_logos/logo-v1',
              file_url: 'https://res.cloudinary.com/demo/image/upload/v1/servora/tenants/rest-202/servora_logos/logo-v1.png',
              original_filename: 'royal-logo-v1.png',
              mime_type: 'image/png',
              file_size: 32000,
              status: 'replaced',
              created_at: '2026-11-01T10:05:00Z',
              replaced_at: '2026-11-29T08:00:00Z',
            },
          ],
        },
      })
    )

    const details = await getAdminRestaurantDetails('rest-202')

    expect(details.restaurant.owner_name).toBe('Vikram Mehta')
    expect(details.restaurant.city).toBe('Bengaluru')
    expect(details.restaurant.state).toBe('Karnataka')
    expect(details.restaurant.pin_code).toBe('560025')
    expect(details.restaurant.fssai_number).toBe('11223344556677')
    expect(eqRecorded.restaurant_uploads).toEqual([['restaurant_id', 'rest-202']])

    // Active assets: Logo (from restaurant_uploads with real fileSize), FSSAI Document, Payment Proof
    expect(details.uploadedAssets.map((a) => a.category)).toEqual([
      'Logo',
      'FSSAI Document',
      'Payment Proof',
    ])
    expect(details.uploadedAssets[0]).toMatchObject({
      originalFilename: 'royal-logo-v2.png',
      fileSize: 48210,
      visibility: 'public_media',
    })
    expect(details.uploadedAssets[1].visibility).toBe('private_legal')
    expect(details.uploadedAssets[2].visibility).toBe('private_payment_proof')

    // Replacement history preserved in uploadHistory
    expect(details.uploadHistory.some((h) => h.verificationStatus === 'replaced' && h.originalFilename === 'royal-logo-v1.png')).toBe(true)
  })

  it('records upload metadata with replacement and deletion lifecycle', async () => {
    const ops = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        update: vi.fn((payload) => {
          ops.push({ type: 'update', table, payload })
          return chain
        }),
        insert: vi.fn((payload) => {
          ops.push({ type: 'insert', table, payload })
          return chain
        }),
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        maybeSingle: vi.fn(async () => ({ data: { id: 'up-new' }, error: null })),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    const rid = '11111111-1111-4111-8111-111111111111'
    await recordRestaurantUpload({
      restaurantId: rid,
      category: 'Payment Proof',
      fileUrl: 'https://res.cloudinary.com/demo/image/upload/v1/proof.png',
      storagePath: 'servora/tenants/1111/servora_payment_proofs/proof',
      originalFilename: 'gpay-receipt.png',
      mimeType: 'image/png',
      fileSize: 102400,
      relatedEntityId: '123456789012',
      replaceExistingActive: true,
    })

    expect(ops[0]).toMatchObject({
      type: 'update',
      table: 'restaurant_uploads',
      payload: expect.objectContaining({ status: 'replaced' }),
    })
    expect(ops[1]).toMatchObject({
      type: 'insert',
      table: 'restaurant_uploads',
      payload: expect.objectContaining({
        restaurant_id: rid,
        category: 'Payment Proof',
        visibility: ASSET_VISIBILITY_BY_CATEGORY['Payment Proof'],
        original_filename: 'gpay-receipt.png',
        file_size: 102400,
        status: 'active',
      }),
    })

    await markRestaurantUploadDeleted({
      restaurantId: rid,
      category: 'Payment Proof',
      fileUrl: 'https://res.cloudinary.com/demo/image/upload/v1/proof.png',
    })

    expect(ops[2]).toMatchObject({
      type: 'update',
      table: 'restaurant_uploads',
      payload: expect.objectContaining({ status: 'deleted' }),
    })
  })
})
