-- ========== Extend prep time RPC ==========
-- Allows the comercio to communicate to the customer that the order will
-- take a few extra minutes. The customer is notified via push (handled in
-- the server action). Idempotent on schema; safe to re-run.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS extra_prep_minutes integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.business_extend_prep_time(
  p_order_id uuid,
  p_extra_minutes int
)
RETURNS orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_row orders;
BEGIN
  IF p_extra_minutes IS NULL OR p_extra_minutes < 1 OR p_extra_minutes > 60 THEN
    RAISE EXCEPTION 'p_extra_minutes debe estar entre 1 y 60';
  END IF;

  UPDATE orders
     SET extra_prep_minutes = extra_prep_minutes + p_extra_minutes
   WHERE id = p_order_id
     AND status IN ('preparing'::order_status, 'pending_business'::order_status)
     AND business_id IN (
       SELECT id FROM businesses WHERE owner_id = auth.uid()
     )
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se puede extender el tiempo de preparación de este pedido.';
  END IF;

  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.business_extend_prep_time(uuid, int) TO authenticated;
