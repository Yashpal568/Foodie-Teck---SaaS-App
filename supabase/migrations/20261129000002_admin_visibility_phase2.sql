-- ==============================================================================
-- MIGRATION 20261129000002: ADMIN VISIBILITY PHASE 2
-- 1. Additive optional profile & legal columns on public.restaurants
-- 2. Optional payment_proof_url on public.payment_verifications
-- 3. Centralized public.restaurant_uploads audit trail table with strict RLS
-- ==============================================================================

BEGIN;

-- 1. Additive restaurant owner, split address, and optional FSSAI columns
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS owner_name TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS city TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS state TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS pin_code TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS fssai_number TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS fssai_doc_url TEXT DEFAULT '';

-- 2. Optional payment proof URL on payment_verifications (UTR remains required)
ALTER TABLE public.payment_verifications
  ADD COLUMN IF NOT EXISTS payment_proof_url TEXT DEFAULT '';

-- 3. Centralized Upload Metadata & Audit Trail
CREATE TABLE IF NOT EXISTS public.restaurant_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (
    category IN ('Logo', 'Cover Banner', 'Menu Item', 'FSSAI Document', 'Payment Proof')
  ),
  visibility TEXT NOT NULL DEFAULT 'public_media' CHECK (
    visibility IN ('public_media', 'private_legal', 'private_payment_proof')
  ),
  storage_provider TEXT NOT NULL DEFAULT 'cloudinary',
  storage_path TEXT NOT NULL DEFAULT '',
  public_id TEXT DEFAULT '',
  file_url TEXT NOT NULL,
  original_filename TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  file_size BIGINT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'replaced', 'deleted')),
  related_entity_id TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  replaced_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_restaurant_uploads_restaurant_id
  ON public.restaurant_uploads (restaurant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_restaurant_uploads_category
  ON public.restaurant_uploads (restaurant_id, category, status);

ALTER TABLE public.restaurant_uploads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "restaurant_uploads_tenant_select" ON public.restaurant_uploads;
CREATE POLICY "restaurant_uploads_tenant_select"
  ON public.restaurant_uploads
  FOR SELECT
  TO authenticated
  USING (private.owns_restaurant(restaurant_id));

DROP POLICY IF EXISTS "restaurant_uploads_tenant_insert" ON public.restaurant_uploads;
CREATE POLICY "restaurant_uploads_tenant_insert"
  ON public.restaurant_uploads
  FOR INSERT
  TO authenticated
  WITH CHECK (
    private.owns_restaurant(restaurant_id)
    AND (uploaded_by IS NULL OR uploaded_by = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "restaurant_uploads_tenant_update" ON public.restaurant_uploads;
CREATE POLICY "restaurant_uploads_tenant_update"
  ON public.restaurant_uploads
  FOR UPDATE
  TO authenticated
  USING (private.owns_restaurant(restaurant_id))
  WITH CHECK (private.owns_restaurant(restaurant_id));

DROP POLICY IF EXISTS "restaurant_uploads_admin_delete" ON public.restaurant_uploads;
CREATE POLICY "restaurant_uploads_admin_delete"
  ON public.restaurant_uploads
  FOR DELETE
  TO authenticated
  USING (private.is_platform_admin());

COMMIT;
