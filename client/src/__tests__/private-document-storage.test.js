import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const mockGetUser = vi.fn()
const mockFrom = vi.fn()
const mockStorageFrom = vi.fn()
const mockVerifyAdminSession = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: (...args) => mockGetUser(...args),
    },
    from: (...args) => mockFrom(...args),
    storage: {
      from: (...args) => mockStorageFrom(...args),
    },
  },
}))

vi.mock('@/lib/adminAuth', () => ({
  verifyAdminSession: (...args) => mockVerifyAdminSession(...args),
}))

import {
  PRIVATE_BUCKETS,
  uploadPrivateDocument,
  createPrivateSignedUrl,
  cleanupOrphanedUpload,
  retryOrphanedStorageCleanup,
  parsePrivateStorageRef,
  buildTenantStoragePath,
  validatePrivateDocument,
} from '@/services/privateStorage.service'
import { markPreviousUploadsReplaced } from '@/services/uploadMetadata.service'
import { updateRestaurantProfile } from '@/services/restaurant.service'
import { getAdminRestaurantDetails } from '@/lib/adminDataService'

const REST_A = '11111111-1111-4111-8111-111111111111'
const REST_B = '22222222-2222-4222-8222-222222222222'
const OWNER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

describe('Phase 3: Private Document Storage & Security Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetUser.mockResolvedValue({ data: { user: { id: OWNER_A } }, error: null })
    mockVerifyAdminSession.mockResolvedValue({ authenticated: true, admin: { id: 'admin-1' } })
  })

  it('allows restaurant owner to upload FSSAI certificate (PDF) to private legal bucket with tenant-scoped path', async () => {
    const uploadSpy = vi.fn(async () => ({ data: { path: 'ok' }, error: null }))
    mockStorageFrom.mockReturnValue({ upload: uploadSpy })

    const insertedRows = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        maybeSingle: vi.fn(async () => {
          if (table === 'restaurants') return { data: { id: REST_A, owner_id: OWNER_A }, error: null }
          return { data: { id: 'up-1' }, error: null }
        }),
        update: vi.fn(() => chain),
        insert: vi.fn((payload) => {
          insertedRows.push({ table, payload })
          return chain
        }),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    const pdfFile = new File(['%PDF-1.4 fake'], 'fssai-license.pdf', { type: 'application/pdf' })
    const res = await uploadPrivateDocument({
      fileOrBase64: pdfFile,
      bucket: PRIVATE_BUCKETS.LEGAL,
      restaurantId: REST_A,
      category: 'FSSAI Document',
      replaceExistingActive: true,
    })

    expect(mockStorageFrom).toHaveBeenCalledWith('restaurant-legal-documents')
    expect(uploadSpy).toHaveBeenCalledTimes(1)
    const [uploadedPath, , uploadOpts] = uploadSpy.mock.calls[0]
    expect(uploadedPath.startsWith(`${REST_A}/`)).toBe(true)
    expect(uploadedPath).toContain('fssai-license.pdf')
    expect(uploadOpts.upsert).toBe(false)

    expect(res.storageRef).toBe(`supabase-storage://restaurant-legal-documents/${uploadedPath}`)
    expect(res.storageRef).not.toContain('token=')
    expect(insertedRows[0].payload).toMatchObject({
      restaurant_id: REST_A,
      uploaded_by: OWNER_A,
      category: 'FSSAI Document',
      visibility: 'private_legal',
      storage_provider: 'supabase_storage',
      storage_bucket: 'restaurant-legal-documents',
      storage_path: uploadedPath,
      file_url: res.storageRef,
      original_filename: 'fssai-license.pdf',
      mime_type: 'application/pdf',
    })
  })

  it('allows restaurant owner to upload UPI payment screenshot to private payment-proofs bucket', async () => {
    const uploadSpy = vi.fn(async () => ({ data: { path: 'ok' }, error: null }))
    mockStorageFrom.mockReturnValue({ upload: uploadSpy })

    const insertedRows = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        maybeSingle: vi.fn(async () => {
          if (table === 'restaurants') return { data: { id: REST_A, owner_id: OWNER_A }, error: null }
          return { data: { id: 'up-2' }, error: null }
        }),
        update: vi.fn(() => chain),
        insert: vi.fn((payload) => {
          insertedRows.push({ table, payload })
          return chain
        }),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    const screenshot = new File(['pngbytes'], 'gpay-utr.png', { type: 'image/png' })
    const res = await uploadPrivateDocument({
      fileOrBase64: screenshot,
      bucket: PRIVATE_BUCKETS.PAYMENT_PROOF,
      restaurantId: REST_A,
      category: 'Payment Proof',
      relatedEntityId: '123456789012',
    })

    expect(mockStorageFrom).toHaveBeenCalledWith('restaurant-payment-proofs')
    expect(res.storageRef.startsWith(`supabase-storage://restaurant-payment-proofs/${REST_A}/`)).toBe(true)
    expect(insertedRows[0].payload).toMatchObject({
      category: 'Payment Proof',
      visibility: 'private_payment_proof',
      related_entity_id: '123456789012',
    })
  })

  it('denies Restaurant A owner from uploading to Restaurant B', async () => {
    mockFrom.mockImplementation(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: { id: REST_B, owner_id: 'other-owner-uuid' }, error: null }),
        }),
      }),
    }))

    const file = new File(['img'], 'hack.png', { type: 'image/png' })
    await expect(
      uploadPrivateDocument({
        fileOrBase64: file,
        bucket: PRIVATE_BUCKETS.LEGAL,
        restaurantId: REST_B,
        category: 'FSSAI Document',
      })
    ).rejects.toThrow('Unauthorized: You do not own this restaurant.')
    expect(mockStorageFrom).not.toHaveBeenCalled()
  })

  it('denies unauthenticated users from uploading or generating signed URLs', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null })
    mockVerifyAdminSession.mockResolvedValue({ authenticated: false })

    const file = new File(['img'], 'doc.png', { type: 'image/png' })
    await expect(
      uploadPrivateDocument({
        fileOrBase64: file,
        bucket: PRIVATE_BUCKETS.LEGAL,
        restaurantId: REST_A,
        category: 'FSSAI Document',
      })
    ).rejects.toThrow('Authentication required')

    await expect(
      createPrivateSignedUrl({
        storageRef: `supabase-storage://restaurant-legal-documents/${REST_A}/doc.png`,
        requireAdmin: true,
      })
    ).rejects.toThrow('Unauthorized: Platform Admin authentication is required.')
  })

  it('generates and refreshes short-lived signed URLs for authorized Platform Admin without persisting them', async () => {
    let callCount = 0
    const createSignedUrlSpy = vi.fn(async (_path, ttl) => {
      callCount += 1
      return {
        data: { signedUrl: `https://example.supabase.co/storage/v1/object/sign/doc.png?token=tok-${callCount}&ttl=${ttl}` },
        error: null,
      }
    })
    mockStorageFrom.mockReturnValue({ createSignedUrl: createSignedUrlSpy })

    const ref = `supabase-storage://restaurant-payment-proofs/${REST_A}/1700-abc-utr.png`
    const first = await createPrivateSignedUrl({ storageRef: ref, expiresIn: 120, requireAdmin: true })
    const refreshed = await createPrivateSignedUrl({ storageRef: ref, expiresIn: 120, requireAdmin: true })

    expect(first.signedUrl).toContain('token=tok-1')
    expect(refreshed.signedUrl).toContain('token=tok-2')
    expect(createSignedUrlSpy).toHaveBeenCalledWith(`${REST_A}/1700-abc-utr.png`, 120)
  })

  it('validates MIME types, file sizes, and collision-resistant tenant paths', () => {
    const exe = new File(['mz'], 'malware.exe', { type: 'application/x-msdownload' })
    expect(() => validatePrivateDocument(exe, PRIVATE_BUCKETS.LEGAL)).toThrow(/Unsupported file type/)

    const pdf = new File(['%PDF'], 'cert.pdf', { type: 'application/pdf' })
    expect(() => validatePrivateDocument(pdf, PRIVATE_BUCKETS.PAYMENT_PROOF)).toThrow(/Unsupported file type/)
    expect(() => validatePrivateDocument(pdf, PRIVATE_BUCKETS.LEGAL)).not.toThrow()

    const path1 = buildTenantStoragePath(REST_A, '../evil/../../my cert.pdf')
    const path2 = buildTenantStoragePath(REST_A, '../evil/../../my cert.pdf')
    expect(path1.startsWith(`${REST_A}/`)).toBe(true)
    expect(path1).not.toContain('..')
    expect(path1).not.toBe(path2)
    expect(parsePrivateStorageRef(`supabase-storage://restaurant-legal-documents/${path1}`)).toEqual({
      bucket: 'restaurant-legal-documents',
      storagePath: path1,
    })
  })

  it('exposes private storage references in getAdminRestaurantDetails without permanent public URLs', async () => {
    mockFrom.mockImplementation((table) => {
      const dataMap = {
        restaurants: {
          id: REST_A,
          owner_id: OWNER_A,
          business_name: 'Private Doc Kitchen',
          fssai_doc_url: `supabase-storage://restaurant-legal-documents/${REST_A}/fssai.pdf`,
          logo_url: 'https://res.cloudinary.com/demo/image/upload/v1/logo.png',
        },
        gst_settings: null,
        subscriptions: [],
        payment_verifications: [
          {
            id: 'pv-1',
            utr_number: '555666777888',
            payment_proof_url: `supabase-storage://restaurant-payment-proofs/${REST_A}/proof.png`,
            status: 'PENDING_APPROVAL',
          },
        ],
        menu_items: [],
        restaurant_uploads: [],
      }
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        order: vi.fn(async () => ({ data: dataMap[table] ?? [], error: null })),
        maybeSingle: vi.fn(async () => ({ data: dataMap[table] ?? null, error: null })),
        then: (resolve) => Promise.resolve({ data: [], count: 2, error: null }).then(resolve),
      }
      return chain
    })

    const details = await getAdminRestaurantDetails(REST_A)
    const fssai = details.uploadedAssets.find((a) => a.category === 'FSSAI Document')
    const proof = details.uploadedAssets.find((a) => a.category === 'Payment Proof')
    const logo = details.uploadedAssets.find((a) => a.category === 'Logo')

    expect(fssai).toMatchObject({
      isPrivateStorage: true,
      storageBucket: 'restaurant-legal-documents',
      storageProvider: 'supabase_storage',
      url: '',
      isValidUrl: true,
      mimeType: 'application/pdf',
    })
    expect(proof).toMatchObject({
      isPrivateStorage: true,
      storageBucket: 'restaurant-payment-proofs',
      url: '',
      isValidUrl: true,
    })
    expect(logo).toMatchObject({
      isPrivateStorage: false,
      storageProvider: 'cloudinary',
      url: 'https://res.cloudinary.com/demo/image/upload/v1/logo.png',
    })
  })

  it('verifies private storage migration defines non-public buckets and restrictive RLS policies', () => {
    const migrationPath = path.resolve(
      import.meta.dirname,
      '..',
      '..',
      '..',
      'supabase',
      'migrations',
      '20261129000003_private_document_storage.sql'
    )
    const sql = fs.readFileSync(migrationPath, 'utf8')
    expect(sql).toContain("'restaurant-legal-documents'")
    expect(sql).toContain("'restaurant-payment-proofs'")
    expect(sql).toContain('FALSE')
    expect(sql).toContain('private.owns_restaurant')
    expect(sql).toContain('private.is_platform_admin')
    expect(sql).not.toMatch(/CREATE POLICY[\s\S]*?TO\s+(anon|public)\b/i)
  })

  it('cleans up orphaned storage object when metadata insertion fails (Scenario A)', async () => {
    const uploadSpy = vi.fn(async () => ({ data: { path: 'ok' }, error: null }))
    const removeSpy = vi.fn(async () => ({ data: [], error: null }))
    mockStorageFrom.mockReturnValue({ upload: uploadSpy, remove: removeSpy })

    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        maybeSingle: vi.fn(async () => {
          if (table === 'restaurants') return { data: { id: REST_A, owner_id: OWNER_A }, error: null }
          return { data: null, error: { message: 'metadata insert failed' } }
        }),
        insert: vi.fn(() => chain),
        update: vi.fn(() => chain),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    const file = new File(['%PDF'], 'cert.pdf', { type: 'application/pdf' })
    await expect(
      uploadPrivateDocument({
        fileOrBase64: file,
        bucket: PRIVATE_BUCKETS.LEGAL,
        restaurantId: REST_A,
        category: 'FSSAI Document',
      })
    ).rejects.toThrow('metadata insert failed')

    expect(uploadSpy).toHaveBeenCalledTimes(1)
    expect(removeSpy).toHaveBeenCalledTimes(1)
  })

  it('preserves previous active metadata and cleans up new upload when restaurants.update fails (Scenarios B & C)', async () => {
    const uploadSpy = vi.fn(async () => ({ data: { path: 'ok' }, error: null }))
    const removeSpy = vi.fn(async () => ({ data: [], error: null }))
    mockStorageFrom.mockReturnValue({ upload: uploadSpy, remove: removeSpy })

    const uploadUpdates = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        neq: vi.fn(() => chain),
        insert: vi.fn(() => chain),
        update: vi.fn((payload) => {
          if (table === 'restaurant_uploads') uploadUpdates.push(payload)
          return chain
        }),
        maybeSingle: vi.fn(async () => {
          if (table === 'restaurants') {
            // 1st call: assertMerchantOperational/owner check; 2nd call: restaurants.update fails
            if (uploadSpy.mock.calls.length === 0) {
              return { data: { id: REST_A, owner_id: OWNER_A, status: 'Active' }, error: null }
            }
            return { data: null, error: { message: 'db write timeout' } }
          }
          return { data: { id: 'up-new-1' }, error: null }
        }),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    const file = new File(['%PDF'], 'new-fssai.pdf', { type: 'application/pdf' })
    await expect(
      updateRestaurantProfile(REST_ID_OR_A(), {
        name: 'Spice Villa',
        fssai_doc_url: file,
        fssaiDocMeta: { originalFilename: 'new-fssai.pdf', mimeType: 'application/pdf', fileSize: file.size },
      })
    ).rejects.toThrow('db write timeout')

    // Must NOT mark previous active metadata as replaced
    expect(uploadUpdates.some((u) => u.status === 'replaced')).toBe(false)
    // Must clean up newly uploaded orphan
    expect(removeSpy).toHaveBeenCalledTimes(1)
    expect(uploadUpdates.some((u) => u.status === 'deleted')).toBe(true)
  })

  it('does not roll back newly saved document if marking previous metadata replaced fails (Scenario D)', async () => {
    const uploadSpy = vi.fn(async () => ({ data: { path: 'ok' }, error: null }))
    const removeSpy = vi.fn(async () => ({ data: [], error: null }))
    mockStorageFrom.mockReturnValue({ upload: uploadSpy, remove: removeSpy })

    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        neq: vi.fn(() => Promise.resolve({ error: { message: 'replace step transient error' } })),
        insert: vi.fn(() => chain),
        update: vi.fn(() => chain),
        maybeSingle: vi.fn(async () => {
          if (table === 'restaurants') {
            return {
              data: { id: REST_A, owner_id: OWNER_A, status: 'Active', fssai_doc_url: 'supabase-storage://restaurant-legal-documents/new' },
              error: null,
            }
          }
          return { data: { id: 'up-new-2' }, error: null }
        }),
      }
      return chain
    })

    const file = new File(['%PDF'], 'new-fssai.pdf', { type: 'application/pdf' })
    const saved = await updateRestaurantProfile(REST_A, {
      name: 'Spice Villa',
      fssai_doc_url: file,
      fssaiDocMeta: { originalFilename: 'new-fssai.pdf', mimeType: 'application/pdf', fileSize: file.size },
    })

    expect(saved.fssai_doc_url).toBe('supabase-storage://restaurant-legal-documents/new')
    expect(removeSpy).not.toHaveBeenCalled()
  })

  it('persists durable ORPHAN_CLEANUP_PENDING audit_logs record when Storage remove is denied', async () => {
    mockStorageFrom.mockReturnValue({
      remove: vi.fn(async () => ({ data: null, error: { message: 'new row violates row-level security policy' } })),
    })

    const auditInserts = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        update: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        insert: vi.fn((payload) => {
          if (table === 'audit_logs') auditInserts.push(payload)
          return Promise.resolve({ error: null })
        }),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    const res = await cleanupOrphanedUpload({
      bucket: PRIVATE_BUCKETS.PAYMENT_PROOF,
      storagePath: `${REST_A}/1700-orphan.png`,
      restaurantId: REST_A,
      category: 'Payment Proof',
      storageRef: `supabase-storage://restaurant-payment-proofs/${REST_A}/1700-orphan.png`,
    })

    expect(res.storageRemoved).toBe(false)
    expect(res.auditPersisted).toBe(true)
    expect(auditInserts[0]).toMatchObject({
      restaurant_id: REST_A,
      type: 'ORPHAN_CLEANUP_PENDING',
      severity: 'WARNING',
    })
    expect(auditInserts[0].action).toContain(`supabase-storage://restaurant-payment-proofs/${REST_A}/1700-orphan.png`)
  })

  it('enforces admin auth, non-active guard, and Cloudinary refusal in retryOrphanedStorageCleanup', async () => {
    mockVerifyAdminSession.mockResolvedValueOnce({ authenticated: false })
    await expect(
      retryOrphanedStorageCleanup({
        bucket: PRIVATE_BUCKETS.LEGAL,
        storagePath: `${REST_A}/orphan.pdf`,
        restaurantId: REST_A,
      })
    ).rejects.toThrow('Unauthorized: Platform Admin authentication is required.')

    // Refuses non-private bucket / legacy Cloudinary
    await expect(
      retryOrphanedStorageCleanup({
        bucket: 'servora_logos',
        storagePath: 'https://res.cloudinary.com/demo/logo.png',
        restaurantId: REST_A,
      })
    ).rejects.toThrow(/Only private Supabase Storage buckets/)

    // Refuses deleting currently active document
    const activeRef = `supabase-storage://restaurant-legal-documents/${REST_A}/active-fssai.pdf`
    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
        maybeSingle: vi.fn(async () =>
          table === 'restaurants' ? { data: { fssai_doc_url: activeRef }, error: null } : { data: null, error: null }
        ),
      }
      return chain
    })

    await expect(
      retryOrphanedStorageCleanup({
        bucket: PRIVATE_BUCKETS.LEGAL,
        storagePath: `${REST_A}/active-fssai.pdf`,
        restaurantId: REST_A,
      })
    ).rejects.toThrow(/currently referenced as an active document/)

    // Succeeds for unreferenced orphan and logs ORPHAN_CLEANUP_COMPLETED
    const removeSpy = vi.fn(async () => ({ data: [], error: null }))
    mockStorageFrom.mockReturnValue({ remove: removeSpy })
    const auditInserts = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        limit: vi.fn(() => Promise.resolve({ data: [], error: null })),
        maybeSingle: vi.fn(async () => ({ data: { fssai_doc_url: '' }, error: null })),
        update: vi.fn(() => chain),
        insert: vi.fn((payload) => {
          if (table === 'audit_logs') auditInserts.push(payload)
          return Promise.resolve({ error: null })
        }),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    const done = await retryOrphanedStorageCleanup({
      bucket: PRIVATE_BUCKETS.LEGAL,
      storagePath: `${REST_A}/dead-orphan.pdf`,
      restaurantId: REST_A,
      uploadId: 'up-orphan-1',
    })
    expect(done.ok).toBe(true)
    expect(removeSpy).toHaveBeenCalledWith([`${REST_A}/dead-orphan.pdf`])
    expect(auditInserts[0].type).toBe('ORPHAN_CLEANUP_COMPLETED')
  })

  it('scopes markPreviousUploadsReplaced to records created before the new upload timestamp', async () => {
    const ltSpy = vi.fn(async () => ({ error: null }))
    mockFrom.mockImplementation(() => {
      const chain = {
        update: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        neq: vi.fn(() => chain),
        lt: (...args) => ltSpy(...args),
      }
      return chain
    })

    await markPreviousUploadsReplaced({
      restaurantId: REST_A,
      category: 'FSSAI Document',
      excludeUploadId: 'up-2',
      createdBefore: '2026-11-29T10:30:00Z',
    })

    expect(ltSpy).toHaveBeenCalledWith('created_at', '2026-11-29T10:30:00Z')
  })

  it('refuses to write audit_logs with null restaurant_id or mismatched tenant storagePath', async () => {
    mockStorageFrom.mockReturnValue({
      remove: vi.fn(async () => ({ data: null, error: { message: 'denied' } })),
    })
    const auditInserts = []
    mockFrom.mockImplementation((table) => ({
      update: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              eq: vi.fn(async () => ({ error: null })),
            })),
          })),
        })),
      })),
      insert: vi.fn((payload) => {
        if (table === 'audit_logs') auditInserts.push(payload)
        return Promise.resolve({ error: null })
      }),
    }))

    // 1. Null / non-UUID restaurantId must not write audit_logs
    const resNull = await cleanupOrphanedUpload({
      bucket: PRIVATE_BUCKETS.LEGAL,
      storagePath: `${REST_A}/doc.pdf`,
      restaurantId: null,
      category: 'FSSAI Document',
    })
    expect(resNull.auditPersisted).toBe(false)
    expect(auditInserts).toHaveLength(0)

    // 2. Cross-tenant storagePath (REST_B path under REST_A) must not write audit_logs
    const resMismatch = await cleanupOrphanedUpload({
      bucket: PRIVATE_BUCKETS.LEGAL,
      storagePath: `${REST_B}/doc.pdf`,
      restaurantId: REST_A,
      category: 'FSSAI Document',
    })
    expect(resMismatch.auditPersisted).toBe(false)
    expect(auditInserts).toHaveLength(0)
  })
})

function REST_ID_OR_A() {
  return REST_A
}
