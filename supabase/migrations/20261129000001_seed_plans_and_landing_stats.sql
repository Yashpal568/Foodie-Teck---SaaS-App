-- ============================================================================
-- Public non-PII landing page stats RPC
-- (Subscription plans are managed and posted directly via Admin Panel)
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_public_landing_stats();
CREATE OR REPLACE FUNCTION public.get_public_landing_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_venues bigint;
  v_orders bigint;
  v_menu_items bigint;
BEGIN
  SELECT COUNT(*) INTO v_venues FROM public.restaurants;
  SELECT COUNT(*) INTO v_orders FROM public.orders;
  SELECT COUNT(*) INTO v_menu_items FROM public.menu_items;

  RETURN jsonb_build_object(
    'active_venues', COALESCE(v_venues, 0),
    'total_orders', COALESCE(v_orders, 0),
    'total_menu_items', COALESCE(v_menu_items, 0)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_landing_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_landing_stats() TO anon, authenticated;
