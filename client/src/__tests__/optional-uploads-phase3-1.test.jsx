import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

const mockFrom = vi.fn()
const mockStorageFrom = vi.fn()
const mockGetUser = vi.fn()
const mockRecordPendingPayment = vi.fn()
const mockToastSuccess = vi.fn()
const mockToastError = vi.fn()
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
  getCachedSession: vi.fn(async () => ({ data: { session: null } })),
}))

vi.mock('@/lib/merchantAuth', () => ({
  assertMerchantOperational: vi.fn(async () => true),
}))

vi.mock('@/lib/adminAuth', () => ({
  verifyAdminSession: (...args) => mockVerifyAdminSession(...args),
}))

vi.mock('@/lib/pushNotifications', () => ({
  triggerPushNotification: vi.fn(),
}))

vi.mock('qrcode', () => ({
  default: {
    toDataURL: vi.fn(async () => 'data:image/png;base64,qr'),
  },
}))

vi.mock('framer-motion', () => {
  const cache = {}
  return {
    motion: new Proxy(
      {},
      {
        get: (_t, prop) => {
          if (!cache[prop]) {
            cache[prop] = ({ children, initial: _i, animate: _a, exit: _e, transition: _tr, ...rest }) =>
              React.createElement(prop, rest, children)
          }
          return cache[prop]
        },
      }
    ),
    AnimatePresence: ({ children }) => <>{children}</>,
  }
})

vi.mock('sonner', () => ({
  toast: {
    success: (...args) => mockToastSuccess(...args),
    error: (...args) => mockToastError(...args),
  },
}))

vi.mock('@/lib/adminDataService', async () => {
  const actual = await vi.importActual('@/lib/adminDataService')
  return {
    ...actual,
    recordPendingPayment: (...args) => mockRecordPendingPayment(...args),
  }
})

import { updateRestaurantProfile } from '@/services/restaurant.service'
import { computeRestaurantOnboarding } from '@/lib/adminDataService'
import UPIPaymentModal from '@/components/dashboard/UPIPaymentModal'
import AdminRestaurantDetailsSheet from '@/components/admin/AdminRestaurantDetailsSheet'

const REST_ID = '11111111-1111-4111-8111-111111111111'
const OWNER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'

function mockRestaurantsUpdateChain() {
  const updates = []
  const uploadOps = []
  mockFrom.mockImplementation((table) => {
    const chain = {
      select: vi.fn(() => chain),
      eq: vi.fn(() => chain),
      update: vi.fn((payload) => {
        if (table === 'restaurants') updates.push(payload)
        else uploadOps.push({ type: 'update', table, payload })
        return chain
      }),
      insert: vi.fn((payload) => {
        uploadOps.push({ type: 'insert', table, payload })
        return chain
      }),
      maybeSingle: vi.fn(async () => {
        if (table === 'restaurants') {
          return {
            data: { id: REST_ID, owner_id: OWNER_ID, business_name: 'Spice Villa' },
            error: null,
          }
        }
        return { data: { id: 'up-1' }, error: null }
      }),
      then: (resolve) => Promise.resolve({ error: null }).then(resolve),
    }
    return chain
  })
  return { updates, uploadOps }
}

describe('Phase 3.1: Optional FSSAI & Payment Proof Uploads', () => {
  let container
  let root

  beforeEach(() => {
    vi.clearAllMocks()
    mockGetUser.mockResolvedValue({ data: { user: { id: OWNER_ID, email: 'owner@spice.in' } }, error: null })
    mockVerifyAdminSession.mockResolvedValue({ authenticated: true, admin: { id: 'admin-1' } })
    mockRecordPendingPayment.mockResolvedValue(undefined)
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('saves restaurant profile without FSSAI number or FSSAI certificate', async () => {
    const { updates } = mockRestaurantsUpdateChain()

    await updateRestaurantProfile(REST_ID, {
      name: 'Spice Villa',
      phone: '+91 98111 22334',
      address: '42 MG Road',
      fssai_number: '',
      fssai_doc_url: '',
    })

    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      business_name: 'Spice Villa',
      fssai_number: '',
      fssai_doc_url: '',
    })
    expect(mockStorageFrom).not.toHaveBeenCalled()
  })

  it('saves, replaces, and removes optional FSSAI certificate cleanly', async () => {
    const { updates, uploadOps } = mockRestaurantsUpdateChain()
    const uploadSpy = vi.fn(async () => ({ data: { path: 'ok' }, error: null }))
    mockStorageFrom.mockReturnValue({ upload: uploadSpy })

    const certFile = new File(['%PDF'], 'fssai.pdf', { type: 'application/pdf' })
    await updateRestaurantProfile(REST_ID, {
      name: 'Spice Villa',
      fssai_number: '11223344556677',
      fssai_doc_url: certFile,
      fssaiDocMeta: { originalFilename: 'fssai.pdf', mimeType: 'application/pdf', fileSize: certFile.size },
    })

    expect(mockStorageFrom).toHaveBeenCalledWith('restaurant-legal-documents')
    expect(updates[0].fssai_number).toBe('11223344556677')
    expect(updates[0].fssai_doc_url).toMatch(/^supabase-storage:\/\/restaurant-legal-documents\//)

    // Remove uploaded certificate later
    await updateRestaurantProfile(REST_ID, {
      name: 'Spice Villa',
      fssai_number: '11223344556677',
      fssai_doc_url: '',
    })
    expect(uploadOps.some((op) => op.type === 'update' && op.payload.status === 'deleted')).toBe(true)
  })

  it('does not count missing FSSAI or payment proof against onboarding completion', () => {
    const res = computeRestaurantOnboarding(
      {
        id: REST_ID,
        phone: '+91 98111 22334',
        address: '42 MG Road',
        logo_url: 'https://res.cloudinary.com/demo/image/upload/v1/logo.png',
        fssai_number: '',
        fssai_doc_url: '',
      },
      [{ id: 'sub-1' }]
    )
    expect(res.pct).toBe(100)
    expect(res.missingSteps).toEqual([])
  })

  it('submits UPI payment with valid UTR and NO screenshot (Optional — You can skip this)', async () => {
    const subInserts = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        limit: vi.fn(() => chain),
        maybeSingle: vi.fn(async () => ({ data: null, error: null })),
        insert: vi.fn(async (payload) => {
          if (table === 'subscriptions') subInserts.push(payload)
          return { error: null }
        }),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    await act(async () => {
      root.render(
        <UPIPaymentModal
          open={true}
          onOpenChange={() => {}}
          planName="Starter"
          amount={999}
          restaurantId={REST_ID}
          merchantEmail="owner@spice.in"
          merchantName="Spice Villa"
        />
      )
    })

    expect(document.body.textContent).toContain('Optional — You can skip this')

    const utrInput = document.body.querySelector('input[type="text"]')
    const form = document.body.querySelector('form')
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(utrInput, '123456789012')
      utrInput.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockStorageFrom).not.toHaveBeenCalled()
    expect(subInserts[0].status).toBe('PENDING_APPROVAL')
    expect(mockRecordPendingPayment).toHaveBeenCalledWith(
      expect.objectContaining({
        utrNumber: '123456789012',
        paymentProofUrl: '',
      })
    )
  })

  it('still rejects invalid UTR even when optional screenshot is skipped', async () => {
    await act(async () => {
      root.render(
        <UPIPaymentModal
          open={true}
          onOpenChange={() => {}}
          planName="Starter"
          amount={999}
          restaurantId={REST_ID}
        />
      )
    })

    const utrInput = document.body.querySelector('input[type="text"]')
    const form = document.body.querySelector('form')
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set
      setter.call(utrInput, '123')
      utrInput.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })

    expect(mockToastError).toHaveBeenCalledWith('Invalid Transaction Number', expect.any(Object))
    expect(mockRecordPendingPayment).not.toHaveBeenCalled()
  })

  it('displays Not provided (Optional) in Super Admin sheet when FSSAI and payment proof are absent', async () => {
    mockFrom.mockImplementation((table) => {
      const dataMap = {
        restaurants: {
          id: REST_ID,
          owner_id: OWNER_ID,
          business_name: 'Spice Villa',
          email: 'owner@spice.in',
          phone: '+91 98111 22334',
          address: '42 MG Road',
          fssai_number: '',
          fssai_doc_url: '',
        },
        gst_settings: null,
        subscriptions: [],
        payment_verifications: [
          {
            id: 'pv-1',
            utr_number: '123456789012',
            amount: 999,
            plan_name: 'Starter',
            status: 'PENDING_APPROVAL',
            payment_proof_url: '',
            created_at: '2026-11-29T10:00:00Z',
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
        then: (resolve) => Promise.resolve({ data: [], count: 4, error: null }).then(resolve),
      }
      return chain
    })

    await act(async () => {
      root.render(
        <AdminRestaurantDetailsSheet restaurantId={REST_ID} open={true} onOpenChange={() => {}} />
      )
    })
    await act(async () => {
      await Promise.resolve()
    })

    const text = document.body.textContent
    expect(text).toContain('Not provided (Optional)')
    expect(text).toContain('Certificate: Not provided (Optional)')
    expect(text).toContain('Payment Screenshot: Not provided (Optional)')
  })

  it('throws on database update failure and does not mark uploads deleted prematurely', async () => {
    const uploadOps = []
    mockFrom.mockImplementation((table) => {
      const chain = {
        select: vi.fn(() => chain),
        eq: vi.fn(() => chain),
        update: vi.fn((payload) => {
          if (table !== 'restaurants') uploadOps.push({ type: 'update', table, payload })
          return chain
        }),
        maybeSingle: vi.fn(async () => {
          if (table === 'restaurants') {
            return { data: null, error: { message: 'RLS permission denied' } }
          }
          return { data: null, error: null }
        }),
        then: (resolve) => Promise.resolve({ error: null }).then(resolve),
      }
      return chain
    })

    await expect(
      updateRestaurantProfile(REST_ID, {
        name: 'Spice Villa',
        fssai_doc_url: '',
      })
    ).rejects.toThrow('RLS permission denied')

    expect(uploadOps).toHaveLength(0)
  })

  it('clears stale payment screenshot when UPIPaymentModal is closed and reopened', async () => {
    await act(async () => {
      root.render(
        <UPIPaymentModal
          open={true}
          onOpenChange={() => {}}
          planName="Starter"
          amount={999}
          restaurantId={REST_ID}
        />
      )
    })

    const fileInput = document.body.querySelector('input[type="file"]')
    const file = new File(['img'], 'old-proof.png', { type: 'image/png' })
    await act(async () => {
      Object.defineProperty(fileInput, 'files', { value: [file], configurable: true })
      fileInput.dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(document.body.textContent).toContain('old-proof.png')

    // Close and reopen modal
    await act(async () => {
      root.render(
        <UPIPaymentModal
          open={false}
          onOpenChange={() => {}}
          planName="Starter"
          amount={999}
          restaurantId={REST_ID}
        />
      )
    })
    await act(async () => {
      root.render(
        <UPIPaymentModal
          open={true}
          onOpenChange={() => {}}
          planName="Starter"
          amount={999}
          restaurantId={REST_ID}
        />
      )
    })

    expect(document.body.textContent).not.toContain('old-proof.png')
  })
})
