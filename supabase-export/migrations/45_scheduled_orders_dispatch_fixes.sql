-- Dos bugs de "pedidos programados" (accepts_scheduled) que hacían que la
-- función existiera en el schema pero no funcionara bien en la práctica:
--
-- 1. cancel_stale_pending_orders cancelaba CUALQUIER pedido pending_business
--    a los 10 minutos de creado, sin importar is_scheduled. Un comercio con
--    un pedido programado para mañana tenía en los hechos solo 10 minutos
--    para aceptarlo hoy, o se cancelaba solo. Ahora los pedidos programados
--    tienen hasta el propio scheduled_for para ser aceptados.
--
-- 2. rider_claim_order (y la query getAvailablePickups que la espeja del
--    lado del cliente) dejaba a cualquier rider tomar un pedido programado
--    apenas el comercio lo aceptaba, aunque fuera para dentro de varios
--    días. Ahora un pedido programado sólo es reclamable cuando faltan 2hs
--    o menos para scheduled_for.

CREATE OR REPLACE FUNCTION public.cancel_stale_pending_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count int := 0;
  v_tmp   int;
BEGIN
  -- Pedidos pending_business inmediatos sin respuesta del comercio en 10 min.
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió a tiempo.')
    WHERE status = 'pending_business'::order_status
      AND NOT is_scheduled
      AND created_at < now() - INTERVAL '10 minutes'
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  -- Pedidos pending_business PROGRAMADOS: el comercio tiene hasta el
  -- horario programado (no 10 minutos desde la creación) para aceptarlos.
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió antes del horario programado.')
    WHERE status = 'pending_business'::order_status
      AND is_scheduled
      AND scheduled_for < now()
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  -- Pedidos pending_payment (MP) sin confirmar en 45 min.
  -- El cliente inició el checkout de MP pero nunca pagó.
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = 'Cancelado automáticamente: pago no completado.'
    WHERE status = 'pending_payment'::order_status
      AND created_at < now() - INTERVAL '45 minutes'
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  RETURN v_count;
END $$;

CREATE OR REPLACE FUNCTION public.rider_claim_order(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_rider_id uuid;
  v_rider_city uuid;
  v_biz_city uuid;
  v_is_scheduled boolean;
  v_scheduled_for timestamptz;
  v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  SELECT id, city_id INTO v_rider_id, v_rider_city FROM riders
  WHERE user_id = auth.uid() AND status = 'active';
  IF v_rider_id IS NULL THEN
    RAISE EXCEPTION 'Tu cuenta de rider no está activa.';
  END IF;

  IF public.rider_is_debt_blocked(v_rider_id) THEN
    RAISE EXCEPTION 'Tu saldo pendiente supera el límite. Depositá antes de tomar más pedidos.';
  END IF;

  -- Ciudad del comercio del pedido. Si rider o comercio no tienen ciudad
  -- asignada (datos legacy), no bloqueamos.
  SELECT b.city_id, o.is_scheduled, o.scheduled_for
    INTO v_biz_city, v_is_scheduled, v_scheduled_for
  FROM orders o JOIN businesses b ON b.id = o.business_id
  WHERE o.id = p_order_id;

  IF v_rider_city IS NOT NULL AND v_biz_city IS NOT NULL AND v_rider_city <> v_biz_city THEN
    RAISE EXCEPTION 'Este pedido es de otra ciudad.';
  END IF;

  IF v_is_scheduled AND v_scheduled_for > now() + INTERVAL '2 hours' THEN
    RAISE EXCEPTION 'Este pedido es programado y todavía no está disponible para retirar.';
  END IF;

  UPDATE orders
  SET rider_id = v_rider_id
  WHERE id = p_order_id
    AND status IN ('preparing'::order_status, 'ready_for_pickup'::order_status, 'awaiting_rider'::order_status)
    AND rider_id IS NULL
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya fue tomado por otro rider o no está disponible.';
  END IF;

  RETURN v_row;
END $$;
