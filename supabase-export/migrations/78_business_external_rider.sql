-- El comercio puede despachar el pedido con su propio repartidor.
--
-- Hasta ahora external_delivery (migración 62) era sólo del admin de Piki:
-- se marcaba después del hecho, para reportes. El comercio no tenía forma de
-- decir "este lo mando yo" — su única salida era business_mark_delivered, que
-- salta directo a entregado y le deja al cliente un pedido que pasa de
-- "preparando" a "entregado" sin ningún estado en el medio.
--
-- El flujo nuevo espeja el del rider de la app:
--   asignar repartidor propio  ->  salió con el pedido  ->  entregado
--
-- El candado importante: apenas el pedido queda marcado como externo, ningún
-- rider de Piki puede tomarlo. Sin eso, el comercio manda a su repartidor y un
-- rider de la app aparece en el local por el mismo pedido.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS external_delivery_name text,
  ADD COLUMN IF NOT EXISTS external_delivery_phone text,
  ADD COLUMN IF NOT EXISTS external_delivery_assigned_at timestamptz;

COMMENT ON COLUMN public.orders.external_delivery_name IS
  'Nombre del repartidor propio del comercio, si el pedido se despachó por afuera de la app.';

-- external_delivery decide quién puede tomar el pedido, así que pasa a estar
-- protegida como el resto del flujo: sólo se puede tocar desde las RPCs, no
-- con un PATCH crudo a la REST API.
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
     OR NEW.external_delivery IS DISTINCT FROM OLD.external_delivery
  THEN
    RAISE EXCEPTION 'No autorizado a modificar el flujo del pedido directamente.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

-- ── El comercio asigna su propio repartidor ──────────────────────────────
-- No cambia el status: sólo deja registrado quién lo lleva y saca el pedido
-- del pool de riders. El pedido sigue su curso normal hasta que el comercio
-- marca que salió.
CREATE OR REPLACE FUNCTION public.business_assign_external_rider(
  p_order_id uuid,
  p_name text DEFAULT NULL,
  p_phone text DEFAULT NULL
)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
  SET external_delivery = true,
      external_delivery_name = NULLIF(trim(p_name), ''),
      external_delivery_phone = NULLIF(trim(p_phone), ''),
      external_delivery_assigned_at = now()
  WHERE id = p_order_id
    AND rider_id IS NULL
    AND NOT external_delivery
    AND status IN ('preparing'::order_status,
                   'ready_for_pickup'::order_status,
                   'awaiting_rider'::order_status)
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se puede despachar este pedido con repartidor propio: ya lo tomó un rider de Piki o no está en un estado válido.';
  END IF;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.business_assign_external_rider(uuid, text, text) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.business_assign_external_rider(uuid, text, text) FROM anon;

-- ── Se arrepintió: vuelve al pool de riders de Piki ──────────────────────
CREATE OR REPLACE FUNCTION public.business_clear_external_rider(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
  SET external_delivery = false,
      external_delivery_name = NULL,
      external_delivery_phone = NULL,
      external_delivery_assigned_at = NULL
  WHERE id = p_order_id
    AND external_delivery
    AND status IN ('preparing'::order_status,
                   'ready_for_pickup'::order_status,
                   'awaiting_rider'::order_status)
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya salió con tu repartidor, no se puede devolver al pool.';
  END IF;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.business_clear_external_rider(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.business_clear_external_rider(uuid) FROM anon;

-- ── Salió con el pedido ──────────────────────────────────────────────────
-- Le da al cliente el estado "en camino" real, en vez del salto de
-- "preparando" a "entregado" que dejaba business_mark_delivered.
CREATE OR REPLACE FUNCTION public.business_mark_external_picked_up(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
  SET status = 'in_transit'::order_status,
      picked_up_at = COALESCE(picked_up_at, now())
  WHERE id = p_order_id
    AND external_delivery
    AND rider_id IS NULL
    AND status IN ('preparing'::order_status,
                   'ready_for_pickup'::order_status,
                   'awaiting_rider'::order_status)
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido no está listo para salir con tu repartidor.';
  END IF;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.business_mark_external_picked_up(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.business_mark_external_picked_up(uuid) FROM anon;

-- ── Los riders de Piki no ven ni pueden tomar pedidos externos ───────────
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
  v_external boolean;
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

  SELECT b.city_id, o.is_scheduled, o.scheduled_for, o.external_delivery
    INTO v_biz_city, v_is_scheduled, v_scheduled_for, v_external
  FROM orders o JOIN businesses b ON b.id = o.business_id
  WHERE o.id = p_order_id;

  IF COALESCE(v_external, false) THEN
    RAISE EXCEPTION 'El comercio va a entregar este pedido con su propio repartidor.';
  END IF;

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
    AND NOT external_delivery
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya fue tomado por otro rider o no está disponible.';
  END IF;

  RETURN v_row;
END $$;

-- Mismo criterio en RLS: un pedido despachado por el comercio deja de estar
-- visible en el pool, así no aparece en la lista del rider para fallar recién
-- al tocar "Tomar".
DROP POLICY IF EXISTS orders_rider_select ON public.orders;
CREATE POLICY orders_rider_select ON public.orders
  FOR SELECT TO authenticated
  USING (
    rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
    OR (
      rider_id IS NULL
      AND NOT external_delivery
      AND status = ANY (ARRAY['preparing'::order_status,
                              'ready_for_pickup'::order_status,
                              'awaiting_rider'::order_status])
      AND EXISTS (
        SELECT 1 FROM public.riders r
        WHERE r.user_id = auth.uid() AND r.status = 'active'::rider_status
      )
    )
  );

DROP POLICY IF EXISTS orders_rider_update ON public.orders;
CREATE POLICY orders_rider_update ON public.orders
  FOR UPDATE TO authenticated
  USING (
    rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
    OR (
      rider_id IS NULL
      AND NOT external_delivery
      AND status = ANY (ARRAY['preparing'::order_status,
                              'ready_for_pickup'::order_status,
                              'awaiting_rider'::order_status])
      AND EXISTS (
        SELECT 1 FROM public.riders r
        WHERE r.user_id = auth.uid() AND r.status = 'active'::rider_status
      )
    )
  );
