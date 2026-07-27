-- Corregir cuánto le cobró el repartidor propio después de despachar.
--
-- El costo se cargaba una sola vez, en el formulario de despacho, y después
-- no había forma de tocarlo. Pero es un número que el comercio muchas veces
-- sabe recién al final: el repartidor le cobra al volver, o le cobra distinto
-- de lo que dijo. Sin poder corregirlo, la diferencia queda mal liquidada —
-- business_balances calcula lo que el comercio debe con
--   total − business_payout − external_delivery_cost
-- así que un costo mal cargado le cobra de más o de menos, para siempre.
--
-- SECURITY INVOKER a propósito, igual que business_assign_external_rider: la
-- RLS de orders es la que garantiza que el comercio sólo toque sus pedidos.
-- Se permite hasta después de entregado porque ese es justamente el momento
-- en que el comercio se entera del número real; sólo se cierra en los pedidos
-- que nunca se entregaron.
CREATE OR REPLACE FUNCTION public.business_update_external_rider_cost(
  p_order_id uuid,
  p_cost numeric
)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  IF p_cost IS NULL OR p_cost < 0 THEN
    RAISE EXCEPTION 'El costo del repartidor no puede ser negativo.';
  END IF;

  UPDATE orders
  SET external_delivery_cost = p_cost
  WHERE id = p_order_id
    AND external_delivery
    AND external_delivery_by = 'business'
    AND status NOT IN ('cancelled'::order_status,
                       'rejected_by_business'::order_status)
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sólo podés corregir el costo de un pedido que despachaste con tu propio repartidor.';
  END IF;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.business_update_external_rider_cost(uuid, numeric) TO authenticated;
