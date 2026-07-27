-- external_delivery pasó a significar dos negocios distintos y hay que separarlos.
--
--   'piki'     — Piki tercerizó la entrega a un servicio externo y le pagó
--                (external_delivery_cost es lo que PAGÓ PIKI). Es el uso
--                original de la migración 62, marcado a mano desde /admin-piki.
--   'business' — el comercio despachó con su propio repartidor. El comercio se
--                queda el envío y el cargo de servicio; Piki no paga nada y
--                external_delivery_cost no aplica.
--
-- Sin distinguirlos, al comercio le aparecían los botones de "Salió con el
-- pedido" y "Cancelar y pedir rider de Piki" sobre entregas que había
-- coordinado Piki — un pedido que el comercio no despachó y no controla.
--
-- Lo que el candado tiene en común: en los dos casos el pedido sale del pool
-- de riders de la app. Eso no cambia.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS external_delivery_by text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_external_delivery_by_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_external_delivery_by_check
      CHECK (external_delivery_by IS NULL OR external_delivery_by IN ('piki', 'business'));
  END IF;
END $$;

-- Todo lo que ya estaba marcado como externo lo puso Piki a mano: el flujo del
-- comercio no existía todavía.
UPDATE public.orders
  SET external_delivery_by = 'piki'
  WHERE external_delivery AND external_delivery_by IS NULL;

COMMENT ON COLUMN public.orders.external_delivery_by IS
  'Quién puso el repartidor cuando la entrega no la hace un rider de la app: piki (tercerizada por Piki, con costo) o business (repartidor propio del comercio).';

-- El comercio sólo puede operar sobre SUS despachos, nunca sobre los que
-- coordinó Piki.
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
      external_delivery_by = 'business',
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
      external_delivery_by = NULL,
      external_delivery_name = NULL,
      external_delivery_phone = NULL,
      external_delivery_assigned_at = NULL
  WHERE id = p_order_id
    AND external_delivery
    AND external_delivery_by = 'business'
    AND status IN ('preparing'::order_status,
                   'ready_for_pickup'::order_status,
                   'awaiting_rider'::order_status)
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya salió con tu repartidor, o la entrega la coordinó Piki.';
  END IF;
  RETURN v_row;
END $$;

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
    AND external_delivery_by = 'business'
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
