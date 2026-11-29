-- Public Contact Form -> Admin Support Tickets RPC
-- Allows unauthenticated website visitors on /contact to submit inquiries directly into support_tickets

ALTER TABLE public.support_tickets
  ALTER COLUMN restaurant_id DROP NOT NULL;

DROP FUNCTION IF EXISTS public.submit_public_contact_inquiry(text, text, text, text);

CREATE OR REPLACE FUNCTION public.submit_public_contact_inquiry(
  p_name text,
  p_email text,
  p_subject text,
  p_message text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name text := trim(COALESCE(p_name, ''));
  v_email text := trim(COALESCE(p_email, ''));
  v_subject text := trim(COALESCE(p_subject, ''));
  v_message text := trim(COALESCE(p_message, ''));
  v_id uuid;
BEGIN
  IF v_name = '' OR v_email = '' OR v_message = '' THEN
    RAISE EXCEPTION 'Name, email, and message are required.';
  END IF;

  IF v_subject = '' THEN
    v_subject := 'Website Contact Inquiry';
  END IF;

  INSERT INTO public.support_tickets (
    restaurant_id,
    business_name,
    subject,
    description,
    category,
    priority,
    status,
    updated_at
  )
  VALUES (
    NULL,
    v_name || ' (' || v_email || ')',
    v_subject,
    'From: ' || v_name || E'\nEmail: ' || v_email || E'\n\n' || v_message,
    'Contact Inquiry',
    'MEDIUM',
    'OPEN',
    now()
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('id', v_id, 'status', 'OPEN');
END;
$$;

REVOKE ALL ON FUNCTION public.submit_public_contact_inquiry(text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_public_contact_inquiry(text, text, text, text) TO anon, authenticated;
