import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const mockFrom = vi.fn()
const mockGetCachedSession = vi.fn()

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (...args) => mockFrom(...args),
  },
  getCachedSession: (...args) => mockGetCachedSession(...args),
}))

vi.mock('@/services/restaurant.service', () => ({
  ensureValidRestaurantUUID: vi.fn(async (id) => id),
}))

vi.mock('@/lib/merchantAuth', () => ({
  assertMerchantOperational: vi.fn(async () => true),
}))

import { recordPriceChange } from '@/services/admin.service'
import { logAdminAction } from '@/lib/audit'

const MERCHANT_ALLOWLIST = new Set([
  'MENU_CHANGE',
  'PAYMENT_SUBMITTED',
  'ORPHAN_CLEANUP_PENDING',
])

/**
 * Mirrors the exact PostgreSQL RLS WITH CHECK predicates from
 * supabase/migrations/20261129000004_audit_logs_strict_rls.sql.
 */
function canInsertAuditLog({ isPlatformAdmin, ownedRestaurantIds, row }) {
  // audit_logs_admin_insert
  if (isPlatformAdmin) return true
  // audit_logs_tenant_insert
  if (!row.restaurant_id) return false
  if (!ownedRestaurantIds.includes(row.restaurant_id)) return false
  if (!row.type || !MERCHANT_ALLOWLIST.has(row.type)) return false
  return true
}

const REST_A = '11111111-1111-4111-8111-111111111111'
const REST_B = '22222222-2222-4222-8222-222222222222'

describe('Phase 3.5: Audit Logs RLS Strict Allowlist Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetCachedSession.mockResolvedValue({ data: { session: { user: { email: 'admin@servora.com' } } } })
  })

  it('verifies SQL migration defines split admin + strict allowlist merchant policies without anon access', () => {
    const migrationPath = path.resolve(
      import.meta.dirname,
      '..',
      '..',
      '..',
      'supabase',
      'migrations',
      '20261129000004_audit_logs_strict_rls.sql'
    )
    const sql = fs.readFileSync(migrationPath, 'utf8')

    expect(sql).toContain('DROP POLICY IF EXISTS "audit_logs_tenant_insert" ON public.audit_logs;')
    expect(sql).toContain('CREATE POLICY "audit_logs_admin_insert"')
    expect(sql).toContain('WITH CHECK (private.is_platform_admin())')
    expect(sql).toContain('CREATE POLICY "audit_logs_tenant_insert"')
    expect(sql).toContain('restaurant_id IS NOT NULL')
    expect(sql).toContain('private.owns_restaurant(restaurant_id)')
    expect(sql).toContain("'MENU_CHANGE'")
    expect(sql).toContain("'PAYMENT_SUBMITTED'")
    expect(sql).toContain("'ORPHAN_CLEANUP_PENDING'")

    // Must not allow admin/recovery types in merchant policy or grant anon/public access
    const tenantPolicyBlock = sql.slice(sql.indexOf('CREATE POLICY "audit_logs_tenant_insert"'))
    expect(tenantPolicyBlock).not.toContain('ADMIN_ACTION')
    expect(tenantPolicyBlock).not.toContain('ORPHAN_CLEANUP_COMPLETED')
    expect(tenantPolicyBlock).not.toContain('ORPHAN_CLEANUP_RETRY_FAILED')
    expect(sql).not.toMatch(/CREATE POLICY[\s\S]*?TO\s+(anon|public)\b/i)
  })

  it('allows merchant to insert allowlisted events for own restaurant and denies cross-tenant, NULL, and forged events', () => {
    const merchantCtx = { isPlatformAdmin: false, ownedRestaurantIds: [REST_A] }

    // Allowed events for own restaurant
    for (const type of ['MENU_CHANGE', 'PAYMENT_SUBMITTED', 'ORPHAN_CLEANUP_PENDING']) {
      expect(canInsertAuditLog({ ...merchantCtx, row: { restaurant_id: REST_A, type } })).toBe(true)
    }

    // Cross-tenant denied even for allowed type
    expect(canInsertAuditLog({ ...merchantCtx, row: { restaurant_id: REST_B, type: 'MENU_CHANGE' } })).toBe(false)

    // NULL restaurant_id denied
    expect(canInsertAuditLog({ ...merchantCtx, row: { restaurant_id: null, type: 'MENU_CHANGE' } })).toBe(false)
    expect(canInsertAuditLog({ ...merchantCtx, row: { restaurant_id: null, type: 'ADMIN_ACTION' } })).toBe(false)

    // Forged privileged & arbitrary types denied even on own restaurant
    for (const forgedType of [
      'ADMIN_ACTION',
      'ORPHAN_CLEANUP_COMPLETED',
      'ORPHAN_CLEANUP_RETRY_FAILED',
      'ARBITRARY_CUSTOM_EVENT',
      null,
      '',
    ]) {
      expect(canInsertAuditLog({ ...merchantCtx, row: { restaurant_id: REST_A, type: forgedType } })).toBe(false)
    }
  })

  it('allows platform admin to insert system-wide NULL restaurant_id and tenant-specific recovery events', () => {
    const adminCtx = { isPlatformAdmin: true, ownedRestaurantIds: [] }

    expect(canInsertAuditLog({ ...adminCtx, row: { restaurant_id: null, type: 'ADMIN_ACTION' } })).toBe(true)
    expect(canInsertAuditLog({ ...adminCtx, row: { restaurant_id: REST_A, type: 'ORPHAN_CLEANUP_COMPLETED' } })).toBe(true)
    expect(canInsertAuditLog({ ...adminCtx, row: { restaurant_id: REST_A, type: 'ORPHAN_CLEANUP_RETRY_FAILED' } })).toBe(true)
  })

  it('verifies client audit callers emit expected allowlisted types and scopes', async () => {
    const inserted = []
    mockFrom.mockImplementation((table) => ({
      insert: vi.fn(async (payload) => {
        inserted.push({ table, payload })
        return { error: null }
      }),
    }))

    await recordPriceChange(REST_A, 'Paneer Tikka', 250, 280, 'item-1')
    expect(inserted[0].payload[0]).toMatchObject({
      restaurant_id: REST_A,
      type: 'MENU_CHANGE',
    })

    await logAdminAction('Updated Starter Plan', 'SYSTEM', 'NOMINAL')
    expect(inserted[1].payload).toMatchObject({
      type: 'ADMIN_ACTION',
      action: 'Updated Starter Plan',
    })
  })
})
