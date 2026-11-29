import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'

const mockNavigate = vi.fn()
const mockSignOut = vi.fn(async () => ({ error: null }))
const mockSignUp = vi.fn()
const mockFrom = vi.fn()

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom')
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    Link: ({ to, children, ...props }) => (
      <a href={to} {...props}>
        {children}
      </a>
    ),
  }
})

vi.mock('react-helmet-async', () => ({
  Helmet: ({ children }) => <>{children}</>,
}))

vi.mock('framer-motion', () => {
  const componentCache = {}
  return {
    motion: new Proxy(
      {},
      {
        get: (_target, prop) => {
          if (!componentCache[prop]) {
            componentCache[prop] = ({
              children,
              initial: _i,
              animate: _a,
              exit: _e,
              transition: _t,
              ...rest
            }) => React.createElement(prop, rest, children)
          }
          return componentCache[prop]
        },
      }
    ),
    AnimatePresence: ({ children }) => <>{children}</>,
  }
})

vi.mock('@/lib/supabase', () => ({
  supabase: {
    auth: {
      signUp: (...args) => mockSignUp(...args),
      signOut: (...args) => mockSignOut(...args),
      getUser: vi.fn(async () => ({ data: { user: null }, error: null })),
      getSession: vi.fn(async () => ({ data: { session: null } })),
    },
    from: (...args) => mockFrom(...args),
  },
  getCachedSession: vi.fn(async () => ({ data: { session: null } })),
}))

import RegisterPage from '@/pages/marketing/RegisterPage'

function createRestaurantsTableMock({
  byOwner = { data: null, error: null },
  byEmail = { data: null, error: null },
  insertResult = { data: { id: 'rest-new-1', owner_id: 'user-1' }, error: null },
  updateResult = { error: null },
  throwOnInsert = false,
} = {}) {
  const calls = { selectCount: 0, insertPayload: null, updatePayload: null }
  mockFrom.mockImplementation((table) => {
    if (table !== 'restaurants') {
      throw new Error(`Unexpected table: ${table}`)
    }
    return {
      select: () => ({
        eq: (col) => ({
          maybeSingle: async () => {
            calls.selectCount += 1
            if (col === 'owner_id') return byOwner
            if (col === 'email') return byEmail
            return { data: null, error: null }
          },
        }),
      }),
      insert: (payload) => {
        calls.insertPayload = payload
        return {
          select: () => ({
            maybeSingle: async () => {
              if (throwOnInsert) throw new Error('Unexpected DB crash')
              return insertResult
            },
          }),
        }
      },
      update: (payload) => {
        calls.updatePayload = payload
        return {
          eq: async () => updateResult,
        }
      },
    }
  })
  return calls
}

async function setInputValue(input, value) {
  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  ).set
  await act(async () => {
    nativeSetter.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

async function advanceToStep2(container, { businessName = 'Copper Kitchen', email = 'Owner@Kitchen.in' } = {}) {
  const nameInput = container.querySelector('input[placeholder*="Nocturne"]')
  const emailInput = container.querySelector('input[type="email"]')
  await setInputValue(nameInput, businessName)
  await setInputValue(emailInput, email)

  const nextBtn = Array.from(container.querySelectorAll('button')).find((b) =>
    b.textContent.includes('Next Configuration')
  )
  await act(async () => {
    nextBtn.click()
  })
}

describe('Phase P0: Registration Correctness (RegisterPage)', () => {
  let container
  let root

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    mockNavigate.mockReset()
    mockSignOut.mockClear()
    mockSignUp.mockReset()
    mockFrom.mockReset()
    window.sessionStorage.clear()
    window.localStorage.clear()
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
  })

  it('1 & 6 & 9. Registers immediately without artificial delay, defaults to Fine Dining, provisions workspace, and navigates to /pricing', async () => {
    const calls = createRestaurantsTableMock({
      insertResult: { data: { id: 'rest-uuid-123', owner_id: 'user-123' }, error: null },
    })

    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'user-123', email: 'owner@kitchen.in', identities: [{ id: 'id-1' }] },
        session: { access_token: 'tok-123' },
      },
      error: null,
    })

    await act(async () => {
      root.render(<RegisterPage />)
    })

    await advanceToStep2(container, { businessName: '  Copper Kitchen  ', email: '  Owner@Kitchen.in  ' })

    // Default restaurant type "Fine Dining" is already selected and matches an actual option button
    const fineDiningBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Fine Dining')
    )
    expect(fineDiningBtn.className).toContain('border-blue-600')

    const passInput = container.querySelector('input[type="password"]')
    await setInputValue(passInput, 'StrongPass123')

    const start = Date.now()
    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })
    const elapsedMs = Date.now() - start

    expect(elapsedMs).toBeLessThan(500)
    expect(mockSignUp).toHaveBeenCalledWith({
      email: 'owner@kitchen.in',
      password: 'StrongPass123',
      options: {
        data: {
          business_name: 'Copper Kitchen',
          restaurant_type: 'Fine Dining',
        },
      },
    })
    expect(calls.insertPayload).toMatchObject({
      owner_id: 'user-123',
      business_name: 'Copper Kitchen',
      email: 'owner@kitchen.in',
      status: 'Pending',
    })
    expect(window.sessionStorage.getItem('servora_restaurant_id')).toBe('rest-uuid-123')
    expect(mockNavigate).toHaveBeenCalledWith('/pricing')
  })

  it('9b. Stores selected restaurant type metadata (Cafe) accurately', async () => {
    createRestaurantsTableMock()
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'user-cafe', email: 'cafe@test.in', identities: [{ id: '1' }] },
        session: { access_token: 'tok' },
      },
      error: null,
    })

    await act(async () => {
      root.render(<RegisterPage />)
    })
    await advanceToStep2(container, { businessName: 'Bean Cafe', email: 'cafe@test.in' })

    const cafeBtn = Array.from(container.querySelectorAll('button')).find((b) =>
      b.textContent.trim() === 'Cafe'
    )
    await act(async () => {
      cafeBtn.click()
    })

    await setInputValue(container.querySelector('input[type="password"]'), 'StrongPass123')
    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })

    expect(mockSignUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: {
          data: {
            business_name: 'Bean Cafe',
            restaurant_type: 'Cafe',
          },
        },
      })
    )
  })

  it('2. Handles duplicate email (Supabase error and silent empty identities) and resets loading', async () => {
    mockSignUp.mockResolvedValueOnce({
      data: { user: { id: 'dup-1', identities: [] }, session: null },
      error: null,
    })

    await act(async () => {
      root.render(<RegisterPage />)
    })
    await advanceToStep2(container)
    await setInputValue(container.querySelector('input[type="password"]'), 'StrongPass123')

    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })

    expect(container.textContent).toContain('An account with this email already exists')
    expect(container.textContent).not.toContain('Initializing Protocol.')
    expect(mockFrom).not.toHaveBeenCalled()
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('3 & 10. Handles network failure during signUp and always resets loading state', async () => {
    mockSignUp.mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await act(async () => {
      root.render(<RegisterPage />)
    })
    await advanceToStep2(container)
    await setInputValue(container.querySelector('input[type="password"]'), 'StrongPass123')

    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })

    expect(container.textContent).toContain('Network error while connecting to authentication server')
    expect(container.textContent).not.toContain('Initializing Protocol.')
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('4 & 10. Handles unexpected exception during workspace provisioning and resets loading state', async () => {
    createRestaurantsTableMock({ throwOnInsert: true })
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'user-err', email: 'err@test.in', identities: [{ id: '1' }] },
        session: { access_token: 'tok' },
      },
      error: null,
    })

    await act(async () => {
      root.render(<RegisterPage />)
    })
    await advanceToStep2(container, { businessName: 'Err Bistro', email: 'err@test.in' })
    await setInputValue(container.querySelector('input[type="password"]'), 'StrongPass123')

    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })

    expect(container.textContent).toContain('Unexpected DB crash')
    expect(container.textContent).not.toContain('Initializing Protocol.')
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('5. Preserves email confirmation flow without attempting restaurant DB inserts', async () => {
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'user-confirm', email: 'confirm@test.in', identities: [{ id: '1' }] },
        session: null,
      },
      error: null,
    })

    await act(async () => {
      root.render(<RegisterPage />)
    })
    await advanceToStep2(container, { businessName: 'Confirm Cafe', email: 'confirm@test.in' })
    await setInputValue(container.querySelector('input[type="password"]'), 'StrongPass123')

    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })

    expect(mockFrom).not.toHaveBeenCalled()
    expect(container.textContent).toContain('Check your inbox to confirm your email')
    expect(container.textContent).toContain('confirm@test.in')
    expect(mockNavigate).not.toHaveBeenCalled()
  })

  it('7. Reuses existing restaurant workspace without creating a duplicate', async () => {
    const calls = createRestaurantsTableMock({
      byOwner: { data: { id: 'existing-rest-99', owner_id: 'user-exist' }, error: null },
    })
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'user-exist', email: 'exist@test.in', identities: [{ id: '1' }] },
        session: { access_token: 'tok' },
      },
      error: null,
    })

    await act(async () => {
      root.render(<RegisterPage />)
    })
    await advanceToStep2(container, { businessName: 'Exist Bistro', email: 'exist@test.in' })
    await setInputValue(container.querySelector('input[type="password"]'), 'StrongPass123')

    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })

    expect(calls.insertPayload).toBeNull()
    expect(window.sessionStorage.getItem('servora_restaurant_id')).toBe('existing-rest-99')
    expect(mockNavigate).toHaveBeenCalledWith('/pricing')
  })

  it('8. Surfaces error and does not navigate if restaurant workspace creation fails', async () => {
    createRestaurantsTableMock({
      insertResult: { data: null, error: { message: 'RLS policy violation' } },
    })
    mockSignUp.mockResolvedValue({
      data: {
        user: { id: 'user-fail', email: 'fail@test.in', identities: [{ id: '1' }] },
        session: { access_token: 'tok' },
      },
      error: null,
    })

    await act(async () => {
      root.render(<RegisterPage />)
    })
    await advanceToStep2(container, { businessName: 'Fail Bistro', email: 'fail@test.in' })
    await setInputValue(container.querySelector('input[type="password"]'), 'StrongPass123')

    const submitBtn = container.querySelector('button[type="submit"]')
    await act(async () => {
      submitBtn.click()
    })

    expect(container.textContent).toContain('RLS policy violation')
    expect(container.textContent).not.toContain('Initializing Protocol.')
    expect(mockNavigate).not.toHaveBeenCalled()
  })
})
