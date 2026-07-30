-- "Salió el repartidor" también vale cuando el externo lo consigue Piki.
--
-- La función sólo aceptaba external_delivery_by = 'business'. Si el rider
-- externo lo conseguía Piki, el pedido no tenía forma de pasar a in_transit:
-- quedaba clavado en preparing/ready_for_pickup hasta que alguien lo marcaba
-- entregado de una, perdiendo el tramo "va en camino".
--
-- Para el caso que importa acá los dos son lo mismo: la comida salió del local
-- con alguien que no está en la app de riders (rider_id IS NULL). Quién
-- consiguió a esa persona no cambia en qué estado está el pedido.
--
-- La condición rider_id IS NULL se mantiene: si lo tiene un rider de Piki, el
-- tramo lo marca él desde su app y esto no debe pisarlo.

CREATE OR REPLACE FUNCTION public.business_mark_external_picked_up(p_order_id uuid)
 RETURNS orders
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE v_row orders;
BEGIN
  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
  SET status = 'in_transit'::order_status,
      picked_up_at = COALESCE(picked_up_at, now())
  WHERE id = p_order_id
    AND external_delivery
    AND external_delivery_by IN ('business', 'piki')
    AND rider_id IS NULL
    AND status IN ('preparing'::order_status,
                   'ready_for_pickup'::order_status,
                   'awaiting_rider'::order_status)
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido no está listo para salir con un repartidor externo.';
  END IF;
  RETURN v_row;
END $function$;
