-- The parallel-rider flow lets riders see orders in 'preparing' /
-- 'ready_for_pickup' / 'awaiting_rider' so they can head to the comercio
-- while the food is being made. But the previous rider_claim_order RPC
-- still required status='awaiting_rider', so every rider that tried to
-- claim a preparing/ready_for_pickup order saw 'ya fue tomado por otro
-- rider' even though no other rider had taken it.
--
-- This version accepts any of the three pre-pickup statuses and leaves
-- the food-status untouched. We only attach rider_id; the status will
-- transition to 'picked_up' later via rider_mark_picked_up.

CREATE OR REPLACE FUNCTION public.rider_claim_order(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE
  v_rider_id uuid;
  v_row orders;
BEGIN
  SELECT id INTO v_rider_id FROM riders
  WHERE user_id = auth.uid() AND status = 'active';
  IF v_rider_id IS NULL THEN
    RAISE EXCEPTION 'Tu cuenta de rider no está activa.';
  END IF;

  UPDATE orders
  SET rider_id = v_rider_id
  WHERE id = p_order_id
    AND status IN (
      'preparing'::order_status,
      'ready_for_pickup'::order_status,
      'awaiting_rider'::order_status
    )
    AND rider_id IS NULL
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya fue tomado por otro rider o no está disponible.';
  END IF;

  RETURN v_row;
END $$;
