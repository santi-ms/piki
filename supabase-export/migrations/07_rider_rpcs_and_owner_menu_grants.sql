
-- Owner menu management writes
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_categories TO authenticated;
GRANT UPDATE ON public.businesses TO authenticated;

-- Helper: refresh business open status etc. (handled by owner-update RLS already)

-- ========== Rider onboarding ==========
-- Auto-approves for MVP. In production, an admin reviews documents.
CREATE OR REPLACE FUNCTION public.register_as_rider(
  p_dni text,
  p_vehicle_type vehicle_type,
  p_vehicle_plate text DEFAULT NULL
) RETURNS riders
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_row riders;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE='28000'; END IF;
  IF p_dni IS NULL OR length(trim(p_dni)) < 6 THEN
    RAISE EXCEPTION 'DNI inválido.';
  END IF;

  INSERT INTO riders (user_id, dni, vehicle_type, vehicle_plate, status, availability)
  VALUES (v_user, trim(p_dni), p_vehicle_type, NULLIF(trim(p_vehicle_plate),''), 'active', 'offline')
  ON CONFLICT (user_id) DO UPDATE
    SET dni = EXCLUDED.dni,
        vehicle_type = EXCLUDED.vehicle_type,
        vehicle_plate = EXCLUDED.vehicle_plate,
        updated_at = now()
  RETURNING * INTO v_row;

  UPDATE profiles SET role='rider' WHERE id = v_user AND role <> 'admin';
  RETURN v_row;
END $$;

-- riders.user_id needs unique constraint for ON CONFLICT
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'riders_user_id_key') THEN
    ALTER TABLE riders ADD CONSTRAINT riders_user_id_key UNIQUE (user_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.set_rider_availability(p_avail rider_availability)
RETURNS riders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row riders;
BEGIN
  UPDATE riders SET availability = p_avail, updated_at=now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No estás registrado como rider.'; END IF;
  RETURN v_row;
END $$;

-- ========== Rider order actions ==========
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

  UPDATE orders SET rider_id = v_rider_id,
                    status = 'picked_up'::order_status,
                    picked_up_at = now()
  WHERE id = p_order_id
    AND status = 'awaiting_rider'::order_status
    AND rider_id IS NULL
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya fue tomado por otro rider.';
  END IF;

  UPDATE riders SET availability = 'on_delivery' WHERE id = v_rider_id;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.rider_mark_in_transit(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row orders;
BEGIN
  UPDATE orders SET status='in_transit'::order_status
  WHERE id = p_order_id
    AND status = 'picked_up'::order_status
    AND rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid())
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No podés actualizar este pedido.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.rider_mark_delivered(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE
  v_rider_id uuid;
  v_row orders;
BEGIN
  SELECT id INTO v_rider_id FROM riders WHERE user_id = auth.uid();
  UPDATE orders SET status='delivered'::order_status,
                    delivered_at=now(),
                    payment_status = CASE WHEN payment_method='cash' THEN 'paid'::payment_status
                                          ELSE payment_status END
  WHERE id = p_order_id
    AND rider_id = v_rider_id
    AND status IN ('picked_up','in_transit')
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No podés marcar este pedido como entregado.'; END IF;

  UPDATE riders SET total_deliveries = total_deliveries + 1,
                    availability = 'online'
  WHERE id = v_rider_id;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION
  public.register_as_rider(text, vehicle_type, text),
  public.set_rider_availability(rider_availability),
  public.rider_claim_order(uuid),
  public.rider_mark_in_transit(uuid),
  public.rider_mark_delivered(uuid)
TO authenticated;
