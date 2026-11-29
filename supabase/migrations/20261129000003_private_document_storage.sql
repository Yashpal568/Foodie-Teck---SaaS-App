-- ==============================================================================
-- MIGRATION 20261129000003: PRIVATE DOCUMENT STORAGE & SECURITY HARDENING
-- 1. Create private Supabase Storage buckets:
--    - restaurant-legal-documents
--    - restaurant-payment-proofs
-- 2. Add storage_bucket column to public.restaurant_uploads
-- 3. Enforce strict tenant-isolated + platform-admin RLS on storage.objects
-- ==============================================================================

BEGIN;

-- 1. Additive bucket column on upload metadata table
ALTER TABLE public.restaurant_uploads
  ADD COLUMN IF NOT EXISTS storage_bucket TEXT DEFAULT '';

-- 2. Create private storage buckets (never public)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'restaurant-legal-documents',
    'restaurant-legal-documents',
    FALSE,
    5242880,
    ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif', 'application/pdf']
  ),
  (
    'restaurant-payment-proofs',
    'restaurant-payment-proofs',
    FALSE,
    5242880,
    ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif']
  )
ON CONFLICT (id) DO UPDATE SET
  public = FALSE,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Safe path -> restaurant_id UUID extractor for tenant-scoped paths: <restaurant_uuid>/<filename>
CREATE OR REPLACE FUNCTION private.storage_object_restaurant_id(object_name TEXT)
RETURNS UUID
LANGUAGE SQL
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN split_part(COALESCE(object_name, ''), '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      THEN split_part(object_name, '/', 1)::UUID
    ELSE NULL
  END;
$$;

REVOKE EXECUTE ON FUNCTION private.storage_object_restaurant_id(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.storage_object_restaurant_id(TEXT) TO authenticated, service_role;

-- 4. Restrictive RLS policies on storage.objects for private Servora buckets
DROP POLICY IF EXISTS "servora_private_docs_select" ON storage.objects;
CREATE POLICY "servora_private_docs_select"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('restaurant-legal-documents', 'restaurant-payment-proofs')
    AND (
      private.owns_restaurant(private.storage_object_restaurant_id(name))
      OR private.is_platform_admin()
    )
  );

DROP POLICY IF EXISTS "servora_private_docs_insert" ON storage.objects;
CREATE POLICY "servora_private_docs_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('restaurant-legal-documents', 'restaurant-payment-proofs')
    AND private.owns_restaurant(private.storage_object_restaurant_id(name))
    AND (owner IS NULL OR owner = (SELECT auth.uid()))
  );

DROP POLICY IF EXISTS "servora_private_docs_update" ON storage.objects;
CREATE POLICY "servora_private_docs_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('restaurant-legal-documents', 'restaurant-payment-proofs')
    AND private.owns_restaurant(private.storage_object_restaurant_id(name))
  )
  WITH CHECK (
    bucket_id IN ('restaurant-legal-documents', 'restaurant-payment-proofs')
    AND private.owns_restaurant(private.storage_object_restaurant_id(name))
  );

DROP POLICY IF EXISTS "servora_private_docs_delete" ON storage.objects;
CREATE POLICY "servora_private_docs_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('restaurant-legal-documents', 'restaurant-payment-proofs')
    AND private.is_platform_admin()
  );

COMMIT;
