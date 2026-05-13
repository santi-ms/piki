
-- ========== Order state-transition RPCs ==========
-- All run as SECURITY INVOKER so RLS still applies.
-- Owner actions: rely on orders_business_update RLS.
-- Customer cancel: rely on orders_customer_update RLS.

CREATE OR REPLACE FUNCTION public.business_accept_order(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row orders;
BEGIN
  UPDATE orders SET status='preparing'::order_status, accepted_at=now()
  WHERE id=p_order_id AND status='pending_business'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No se puede aceptar este pedido en su estado actual.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.business_reject_order(p_order_id uuid, p_reason text DEFAULT NULL)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row orders;
BEGIN
  UPDATE orders SET status='rejected_by_business'::order_status,
                    rejection_reason=p_reason,
                    cancelled_at=now()
  WHERE id=p_order_id AND status IN ('pending_business','pending_payment')
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sólo se pueden rechazar pedidos pendientes.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.business_mark_ready(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row orders;
BEGIN
  UPDATE orders SET status='ready_for_pickup'::order_status, ready_at=now()
  WHERE id=p_order_id AND status='preparing'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no está en preparación.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.business_request_rider(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row orders;
BEGIN
  UPDATE orders SET status='awaiting_rider'::order_status
  WHERE id=p_order_id AND status='ready_for_pickup'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no está listo para retirar.'; END IF;
  RETURN v_row;
END $$;

-- TEMP: until we have a rider app. Marks order as delivered directly from
-- the business dashboard for self-pickup or when there is no rider yet.
CREATE OR REPLACE FUNCTION public.business_mark_delivered(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row orders;
BEGIN
  UPDATE orders SET status='delivered'::order_status, delivered_at=now(),
                    payment_status = CASE WHEN payment_method='cash' THEN 'paid'::payment_status
                                          ELSE payment_status END
  WHERE id=p_order_id AND status IN ('ready_for_pickup','awaiting_rider','picked_up','in_transit')
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no se puede marcar como entregado en su estado actual.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.customer_cancel_order(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE v_row orders;
BEGIN
  UPDATE orders SET status='cancelled'::order_status, cancelled_at=now()
  WHERE id=p_order_id
    AND customer_id = auth.uid()
    AND status IN ('pending_payment','pending_business')
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ya no se puede cancelar este pedido.'; END IF;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION
  public.business_accept_order(uuid),
  public.business_reject_order(uuid,text),
  public.business_mark_ready(uuid),
  public.business_request_rider(uuid),
  public.business_mark_delivered(uuid),
  public.customer_cancel_order(uuid)
TO authenticated;

-- ========== Rating RPC + trigger ==========
CREATE OR REPLACE FUNCTION public.create_rating(
  p_order_id uuid,
  p_business_stars integer,
  p_business_comment text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE
  v_user uuid := auth.uid();
  v_order orders%ROWTYPE;
  v_id uuid;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Tenés que iniciar sesión.' USING ERRCODE='28000'; END IF;
  IF p_business_stars < 1 OR p_business_stars > 5 THEN
    RAISE EXCEPTION 'La calificación debe estar entre 1 y 5.';
  END IF;

  SELECT * INTO v_order FROM orders WHERE id = p_order_id;
  IF NOT FOUND OR v_order.customer_id <> v_user THEN
    RAISE EXCEPTION 'Pedido no encontrado.';
  END IF;
  IF v_order.status <> 'delivered' THEN
    RAISE EXCEPTION 'Sólo se pueden calificar pedidos entregados.';
  END IF;
  IF EXISTS (SELECT 1 FROM ratings WHERE order_id = p_order_id) THEN
    RAISE EXCEPTION 'Ya calificaste este pedido.';
  END IF;

  INSERT INTO ratings (order_id, customer_id, business_id, rider_id,
                       business_stars, business_comment)
  VALUES (p_order_id, v_user, v_order.business_id, v_order.rider_id,
          p_business_stars, p_business_comment)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;

GRANT EXECUTE ON FUNCTION public.create_rating(uuid,integer,text) TO authenticated;

-- Trigger: keep businesses.rating_avg / rating_count in sync.
CREATE OR REPLACE FUNCTION public.refresh_business_rating()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE
  v_business_id uuid := COALESCE(NEW.business_id, OLD.business_id);
BEGIN
  UPDATE businesses b SET
    rating_avg = (
      SELECT ROUND(AVG(business_stars)::numeric, 2) FROM ratings
      WHERE business_id = v_business_id AND business_stars IS NOT NULL
    ),
    rating_count = (
      SELECT COUNT(*) FROM ratings
      WHERE business_id = v_business_id AND business_stars IS NOT NULL
    )
  WHERE b.id = v_business_id;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_refresh_business_rating ON public.ratings;
CREATE TRIGGER trg_refresh_business_rating
AFTER INSERT OR UPDATE OR DELETE ON public.ratings
FOR EACH ROW EXECUTE FUNCTION public.refresh_business_rating();

-- ========== Realtime publication ==========
-- Enable realtime on orders so customers can subscribe to status changes.
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
