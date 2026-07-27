-- El comercio carga cuánto le cobra su repartidor al despacharlo.
--
-- La migración 85 liquida la entrega propia con la fórmula
--   debe = total − business_payout − external_delivery_cost
-- pero hasta ahora ese costo sólo se podía cargar desde el panel de Piki, y
-- para el otro caso (entrega tercerizada por Piki). Sin el dato cuenta como 0
-- y el comercio queda debiendo todo lo que cobró por encima de su parte.
--
-- Se agrega como parámetro del despacho para que se registre en el momento, que
-- es cuando el comercio sabe el número. Sigue siendo opcional: si no lo cargan,
-- el default de 0 es el seguro — nunca se asume un pago que nadie registró.
--
-- Hay que dropear la firma de 3 argumentos antes de crear la de 4 con default:
-- si no, una llamada con 3 argumentos queda ambigua entre las dos.
DROP FUNCTION IF EXISTS public.business_assign_external_rider(uuid, text, text);

CREATE OR REPLACE FUNCTION public.business_assign_external_rider(
  p_order_id uuid,
  p_name text DEFAULT NULL,
  p_phone text DEFAULT NULL,
  p_cost numeric DEFAULT NULL
)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  IF p_cost IS NOT NULL AND p_cost < 0 THEN
    RAISE EXCEPTION 'El costo del repartidor no puede ser negativo.';
  END IF;

  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
  SET external_delivery = true,
      external_delivery_by = 'business',
      external_delivery_name = NULLIF(trim(p_name), ''),
      external_delivery_phone = NULLIF(trim(p_phone), ''),
      external_delivery_cost = p_cost,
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

GRANT EXECUTE ON FUNCTION public.business_assign_external_rider(uuid, text, text, numeric) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.business_assign_external_rider(uuid, text, text, numeric) FROM anon;

-- Devolverlo al pool también limpia el costo: si vuelve a los riders de Piki,
-- no quedó ningún repartidor externo a quien pagarle.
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
      external_delivery_cost = NULL,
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
