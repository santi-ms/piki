-- Column: when the rider tapped "Llegué al comercio". Nullable, set once.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS rider_arrived_at_business_at timestamptz;

-- Return an already-claimed order back to the pool.
-- Only the assigned rider can call. Only while the order has not been picked up.
CREATE OR REPLACE FUNCTION public.rider_return_order(
  p_order_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS orders
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_rider_id uuid;
  v_row orders;
BEGIN
  SELECT id INTO v_rider_id FROM riders WHERE user_id = auth.uid();
  IF v_rider_id IS NULL THEN
    RAISE EXCEPTION 'Tu cuenta de rider no está activa.';
  END IF;

  UPDATE orders
    SET rider_id = NULL,
        rider_arrived_at_business_at = NULL
  WHERE id = p_order_id
    AND rider_id = v_rider_id
    AND status IN ('preparing','ready_for_pickup','awaiting_rider')
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No podés devolver este pedido en su estado actual.';
  END IF;

  UPDATE riders SET availability = 'online' WHERE id = v_rider_id;

  -- Reason is currently dropped on the floor; reserved for a future audit log.
  PERFORM p_reason;

  RETURN v_row;
END;
$$;

-- Mark "I'm at the business" so the comercio can see the rider is waiting.
CREATE OR REPLACE FUNCTION public.rider_arrived_at_business(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
DECLARE
  v_rider_id uuid;
  v_row orders;
BEGIN
  SELECT id INTO v_rider_id FROM riders WHERE user_id = auth.uid();
  IF v_rider_id IS NULL THEN
    RAISE EXCEPTION 'Tu cuenta de rider no está activa.';
  END IF;

  UPDATE orders
    SET rider_arrived_at_business_at = now()
  WHERE id = p_order_id
    AND rider_id = v_rider_id
    AND status IN ('preparing','ready_for_pickup','awaiting_rider')
    AND rider_arrived_at_business_at IS NULL
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No podés marcar llegada en este pedido.';
  END IF;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION
  public.rider_return_order(uuid, text),
  public.rider_arrived_at_business(uuid)
TO authenticated;
