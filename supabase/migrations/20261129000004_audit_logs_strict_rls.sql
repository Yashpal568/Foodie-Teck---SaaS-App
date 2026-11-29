-- ==============================================================================
-- MIGRATION 20261129000004: AUDIT LOGS RLS STRICT ALLOWLIST HARDENING
-- Replaces permissive NULL-allowing merchant INSERT policy with:
--   1. audit_logs_admin_insert: Platform Admins may insert system-wide (NULL)
--      and tenant-scoped admin/recovery events.
--   2. audit_logs_tenant_insert: Merchants may insert ONLY tenant-scoped
--      events in the strict allowlist ('MENU_CHANGE', 'PAYMENT_SUBMITTED',
--      'ORPHAN_CLEANUP_PENDING').
-- Note: RLS authorizes tenant scope and event category, not truthfulness of
-- descriptive client-provided fields such as actor or action text.
-- ==============================================================================

BEGIN;

DROP POLICY IF EXISTS "audit_logs_tenant_insert" ON public.audit_logs;
DROP POLICY IF EXISTS "audit_logs_admin_insert" ON public.audit_logs;

CREATE POLICY "audit_logs_admin_insert"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (private.is_platform_admin());

CREATE POLICY "audit_logs_tenant_insert"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    restaurant_id IS NOT NULL
    AND private.owns_restaurant(restaurant_id)
    AND type IN (
      'MENU_CHANGE',
      'PAYMENT_SUBMITTED',
      'ORPHAN_CLEANUP_PENDING'
    )
  );

COMMIT;
