-- A) El reloj de los 15 minutos arrancaba en el momento equivocado.
--
-- stale-sweep cancela los pending_business con created_at de hace más de 15
-- min. Pero en Mercado Pago el pedido NACE en pending_payment y recién pasa a
-- pending_business cuando llega el webhook: si el cliente tardó en pagar
-- (Rapipago, transferencia demorada, o simplemente dudó), el reloj ya venía
-- corriendo desde antes de que el comercio pudiera ver el pedido. El comercio
-- recibía el push de "pedido nuevo" y el de "lo perdiste" casi juntos.
--
-- Se agrega pending_business_at, que marca cuándo el pedido quedó realmente en
-- manos del comercio. Se llena con un trigger y no tocando create_order ni el
-- webhook: es el camino crítico de los pedidos y no conviene reescribirlo por
-- una columna.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS pending_business_at timestamptz;

COMMENT ON COLUMN public.orders.pending_business_at IS
  'Cuándo el pedido quedó en manos del comercio. Es el inicio real del plazo para aceptar.';

-- Los pedidos que ya existen conservan su comportamiento actual.
UPDATE public.orders
   SET pending_business_at = created_at
 WHERE pending_business_at IS NULL;

CREATE OR REPLACE FUNCTION public.stamp_pending_business_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.status = 'pending_business'::order_status
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'pending_business'::order_status)
  THEN
    NEW.pending_business_at := now();
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS stamp_pending_business_at_trg ON public.orders;
CREATE TRIGGER stamp_pending_business_at_trg
  BEFORE INSERT OR UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.stamp_pending_business_at();


-- B) Un cliente podía operar su propio pedido como si fuera el comercio.
--
-- business_accept_order, business_mark_ready, business_mark_delivered y
-- business_request_rider son SECURITY INVOKER y no validan NADA sobre quien
-- llama: confían enteramente en la RLS de orders. Pero orders_customer_update
-- deja al cliente escribir su propia fila, y las cuatro desactivan el guard de
-- workflow con bypass_order_guard. Encadenando tres llamadas, el cliente
-- pasaba su pedido a preparing → ready_for_pickup → delivered sin que el
-- comercio lo viera nunca, con la comisión cargada igual. Y como create_rating
-- sólo exige status='delivered', eso habilitaba reseñas falsas ilimitadas
-- contra cualquier comercio.
--
-- El mismo chequeo cierra de paso que un rider activo pueda marcar "listo para
-- retirar" pedidos de comercios que no conoce.

CREATE OR REPLACE FUNCTION public.assert_business_operator(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- El panel de Piki opera estas RPCs con service_role a nombre del comercio.
  IF auth.role() = 'service_role' OR auth.uid() IS NULL OR public.is_admin() THEN
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1
      FROM orders o
      JOIN businesses b ON b.id = o.business_id
     WHERE o.id = p_order_id
       AND b.owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Sólo el comercio dueño del pedido puede hacer esto.'
      USING ERRCODE = '42501';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.business_accept_order(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE v_row orders;
BEGIN
  PERFORM public.assert_business_operator(p_order_id);
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='preparing'::order_status, accepted_at=now()
  WHERE id=p_order_id AND status='pending_business'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No se puede aceptar este pedido en su estado actual.'; END IF;
  RETURN v_row;
END $function$;

CREATE OR REPLACE FUNCTION public.business_mark_ready(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE v_row orders;
BEGIN
  PERFORM public.assert_business_operator(p_order_id);
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='ready_for_pickup'::order_status, ready_at=now()
  WHERE id=p_order_id AND status='preparing'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no está en preparación.'; END IF;
  RETURN v_row;
END $function$;

CREATE OR REPLACE FUNCTION public.business_request_rider(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE v_row orders;
BEGIN
  PERFORM public.assert_business_operator(p_order_id);
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='awaiting_rider'::order_status
  WHERE id=p_order_id AND status='ready_for_pickup'::order_status
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'El pedido no está listo para retirar.'; END IF;
  RETURN v_row;
END $function$;

-- Además del chequeo de dueño, ya no se puede marcar entregado un pedido que
-- tiene un rider de Piki asignado: ese lo cierra el rider al llegar. Antes la
-- UI lo escondía pero la RPC lo permitía, y si el comercio se adelantaba, al
-- rider le quedaba el pedido colgado y su cuenta en 'on_delivery'.
CREATE OR REPLACE FUNCTION public.business_mark_delivered(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
DECLARE v_row orders;
BEGIN
  PERFORM public.assert_business_operator(p_order_id);
  PERFORM set_config('piki.bypass_order_guard', 'on', true);
  UPDATE orders SET status='delivered'::order_status, delivered_at=now(),
                    payment_status = CASE WHEN payment_method='cash' THEN 'paid'::payment_status
                                          ELSE payment_status END
  WHERE id=p_order_id
    AND status IN ('ready_for_pickup','awaiting_rider','picked_up','in_transit')
    AND rider_id IS NULL
  RETURNING * INTO v_row;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'El pedido no se puede marcar como entregado en su estado actual (si lo tiene un rider, lo cierra él al llegar).';
  END IF;
  RETURN v_row;
END $function$;
