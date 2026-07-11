-- Cierra el último hallazgo pendiente de la auditoría: las columnas de
-- flujo del pedido (status, payment_status, rider_id) no tenían ningún
-- WITH CHECK en las políticas RLS de orders (orders_customer_update,
-- orders_business_update, orders_rider_update). guard_orders_financial_columns
-- ya protegía los montos/partes, pero no estas columnas — así que cualquier
-- parte de un pedido (cliente/comercio/rider) podía hacer un PATCH directo a
-- la REST API y saltarse todas las reglas de negocio codificadas en las RPCs:
-- un rider podía marcar "entregado" sin estar cerca (bypaseando el chequeo de
-- geolocalización de rider_mark_delivered), un rider bloqueado por deuda
-- podía autoasignarse pedidos (bypaseando rider_is_debt_blocked en
-- rider_claim_order), o un pedido en efectivo podía marcarse como
-- paid+delivered sin que el rider ni el cliente hicieran nada.
--
-- Como esas 3 columnas SÍ las tienen que poder escribir las RPCs legítimas
-- del ciclo de vida del pedido —y esas corren con la sesión real del
-- usuario (rider/comercio/cliente), no con admin ni service-role— no alcanza
-- con el mismo bypass "auth.uid() IS NULL OR is_admin()" que usa
-- guard_orders_financial_columns. Se agrega una tercera vía de bypass: un GUC
-- transaccional (piki.bypass_order_guard) que cada RPC de transición declara
-- explícitamente antes de tocar esas columnas. Cualquier otro UPDATE directo
-- a la tabla (PATCH crudo a la REST API) no lo declara, así que cae en la
-- excepción.
--
-- cancel_stale_pending_orders (cron) y el webhook/refund de MP (vía
-- service-role) no necesitan el flag: ya corren con auth.uid() NULL, que ya
-- es una vía de bypass existente.

CREATE OR REPLACE FUNCTION public.guard_orders_workflow_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.is_admin()
     OR current_setting('piki.bypass_order_guard', true) = 'on'
  THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.rider_id IS DISTINCT FROM OLD.rider_id
  THEN
    RAISE EXCEPTION 'No autorizado a modificar el flujo del pedido directamente.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_orders_workflow_columns_trg ON public.orders;
CREATE TRIGGER guard_orders_workflow_columns_trg
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_orders_workflow_columns();

CREATE OR REPLACE FUNCTION public.business_accept_order(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='preparing'::order_status, accepted_at=now()
  WHERE id=p_order_id AND status='pending_business'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No se puede aceptar este pedido en su estado actual.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.business_mark_delivered(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='delivered'::order_status, delivered_at=now(),
                    payment_status = CASE WHEN payment_method='cash' THEN 'paid'::payment_status
                                          ELSE payment_status END
  WHERE id=p_order_id AND status IN ('ready_for_pickup','awaiting_rider','picked_up','in_transit')
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no se puede marcar como entregado en su estado actual.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.business_mark_ready(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='ready_for_pickup'::order_status, ready_at=now()
  WHERE id=p_order_id AND status='preparing'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no está en preparación.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.business_reject_order(p_order_id uuid, p_reason text DEFAULT NULL::text)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='rejected_by_business'::order_status,
                    rejection_reason=p_reason,
                    cancelled_at=now()
  WHERE id=p_order_id AND status IN ('pending_business','pending_payment')
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sólo se pueden rechazar pedidos pendientes.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.business_request_rider(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='awaiting_rider'::order_status
  WHERE id=p_order_id AND status='ready_for_pickup'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no está listo para retirar.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.customer_cancel_order(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='cancelled'::order_status, cancelled_at=now()
  WHERE id=p_order_id
    AND customer_id = auth.uid()
    AND status IN ('pending_payment','pending_business')
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ya no se puede cancelar este pedido.'; END IF;
  RETURN v_row;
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
  SELECT b.city_id INTO v_biz_city
  FROM orders o JOIN businesses b ON b.id = o.business_id
  WHERE o.id = p_order_id;

  IF v_rider_city IS NOT NULL AND v_biz_city IS NOT NULL AND v_rider_city <> v_biz_city THEN
    RAISE EXCEPTION 'Este pedido es de otra ciudad.';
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

CREATE OR REPLACE FUNCTION public.rider_mark_in_transit(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='in_transit'::order_status
  WHERE id = p_order_id
    AND status = 'picked_up'::order_status
    AND rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid())
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No podés actualizar este pedido.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.rider_mark_picked_up(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
declare
  v_rider_id uuid;
  v_row orders;
begin
  perform set_config('piki.bypass_order_guard', 'on', true);
  select id into v_rider_id from riders where user_id = auth.uid();
  if v_rider_id is null then
    raise exception 'Tu cuenta de rider no está activa.';
  end if;

  update orders
    set status = 'picked_up'::order_status,
        picked_up_at = now()
  where id = p_order_id
    and rider_id = v_rider_id
    and status = 'ready_for_pickup'::order_status
  returning * into v_row;

  if not found then
    raise exception 'No podés retirar este pedido en su estado actual.';
  end if;
  return v_row;
end;
$$;

CREATE OR REPLACE FUNCTION public.rider_return_order(p_order_id uuid, p_reason text DEFAULT NULL::text)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE
  v_rider_id uuid;
  v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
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

CREATE OR REPLACE FUNCTION public.rider_mark_delivered(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
declare
  v_rider_id uuid;
  v_rider_loc geography;
  v_order orders;
  v_addr_loc geography;
  v_distance_m numeric;
  v_addr_snap jsonb;
begin
  perform set_config('piki.bypass_order_guard', 'on', true);
  select id, current_location into v_rider_id, v_rider_loc from riders
    where user_id = auth.uid();
  if v_rider_id is null then
    raise exception 'Tu cuenta de rider no está activa.';
  end if;

  select * into v_order from orders
    where id = p_order_id
      and rider_id = v_rider_id
      and status in ('picked_up'::order_status, 'in_transit'::order_status);
  if not found then
    raise exception 'No podés marcar este pedido como entregado.';
  end if;

  v_addr_snap := v_order.delivery_address_snapshot;
  if v_addr_snap ? 'lat' and v_addr_snap ? 'lng' then
    v_addr_loc := ST_SetSRID(ST_MakePoint(
      (v_addr_snap->>'lng')::double precision,
      (v_addr_snap->>'lat')::double precision
    ), 4326)::geography;
  end if;

  if v_rider_loc is not null and v_addr_loc is not null then
    v_distance_m := ST_Distance(v_rider_loc, v_addr_loc);
    if v_distance_m > 1000 then
      raise exception 'Tenés que estar cerca de la dirección de entrega para marcar el pedido como entregado (estás a % m).', round(v_distance_m);
    end if;
  end if;

  update orders set status='delivered'::order_status,
                    delivered_at=now(),
                    payment_status = case when payment_method='cash' then 'paid'::payment_status
                                          else payment_status end
  where id = p_order_id
    and rider_id = v_rider_id
    and status in ('picked_up'::order_status, 'in_transit'::order_status)
  returning * into v_order;

  if not found then
    raise exception 'No podés marcar este pedido como entregado.';
  end if;

  update riders set total_deliveries = total_deliveries + 1,
                    availability = 'online'
    where id = v_rider_id;
  return v_order;
end;
$$;
