import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { getPlanDetails, isLimitReached, getUsagePercentage } from '@/utils/planLimits'
import { parsePlanAccess, parsePlanCycle, encodePlanDescription } from '@/utils/planCycles'
import HeroSection from '@/components/landing/HeroSection'

vi.mock('@/lib/adminAuth', () => ({
  verifyAdminSession: vi.fn(),
}))

describe('Pre-Merge Regression: Plan Entitlements, Landing Fallback & Admin Auth Retry', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('enforces tiered plan limits and CRM/Analytics gating in planLimits', () => {
    const starter = getPlanDetails('Starter')
    expect(starter.tableLimit).toBe(10)
    expect(starter.crmUnlocked).toBe(false)
    expect(starter.advancedAnalytics).toBe(false)
    expect(isLimitReached(10, starter.tableLimit)).toBe(true)
    expect(isLimitReached(9, starter.tableLimit)).toBe(false)
    expect(getUsagePercentage(5, starter.tableLimit)).toBe(50)

    const pro = getPlanDetails('Professional')
    expect(pro.tableLimit).toBe(30)
    expect(pro.crmUnlocked).toBe(true)
    expect(pro.advancedAnalytics).toBe(true)

    const unlimited = getPlanDetails('All-in-One Unlimited')
    expect(unlimited.tableLimit).toBe(9999)
    expect(isLimitReached(500, unlimited.tableLimit)).toBe(false)
    expect(getUsagePercentage(500, unlimited.tableLimit)).toBe(0)
  })

  it('encodes and parses cycle and access tags and applies live DB plan overrides', () => {
    const encoded = encodePlanDescription('Custom growth tier', '3_MONTHS', 90, {
      crmUnlocked: true,
      advancedAnalytics: false,
    })
    expect(encoded).toContain('[CYCLE:3_MONTHS:90]')
    expect(encoded).toContain('[ACCESS:crm=1,analytics=0]')

    const access = parsePlanAccess(encoded)
    expect(access).toEqual({ crmUnlocked: true, advancedAnalytics: false })

    const parsedCycle = parsePlanCycle({ name: 'Starter Quarterly', price: 2499, description: encoded })
    expect(parsedCycle.durationDays).toBe(90)
    expect(parsedCycle.cleanDescription).toBe('Custom growth tier')

    const overridden = getPlanDetails('Starter', {
      id: 'PLN-CUSTOM',
      name: 'Starter Plus',
      price: 1299,
      table_limit: 15,
      menu_item_limit: 200,
      description: encoded,
    })
    expect(overridden.tableLimit).toBe(15)
    expect(overridden.menuItemLimit).toBe(200)
    expect(overridden.crmUnlocked).toBe(true)
    expect(overridden.advancedAnalytics).toBe(false)
  })

  it('renders HeroSection cleanly with fallback KPIs when stats RPC is null', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <HeroSection stats={null} />
      </MemoryRouter>
    )
    expect(html).toContain('Zero-Commission')
    expect(html).toContain('Live Cloud')
    expect(html).toContain('20% Faster')
  })

  it('retries ensureAdminSession when a prior verification attempt returned false', async () => {
    const { verifyAdminSession } = await import('@/lib/adminAuth')
    const { ensureAdminSession } = await import('@/lib/adminSupabase')

    verifyAdminSession
      .mockResolvedValueOnce({ authenticated: false })
      .mockResolvedValueOnce({ authenticated: true, user: { id: 'admin-1' } })

    const first = await ensureAdminSession()
    const second = await ensureAdminSession()

    expect(first).toBeNull()
    expect(second).toEqual({ id: 'admin-1' })
    expect(verifyAdminSession).toHaveBeenCalledTimes(2)
  })
})
