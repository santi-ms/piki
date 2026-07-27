-- Callejón sin salida en 'awaiting_rider': el rider podía tomar el pedido y
-- después no podía retirarlo.
--
-- Cómo se llegaba:
--   1. El comercio marca listo         → ready_for_pickup
--   2. Nadie lo toma, aprieta "buscar
--      rider" (business_request_rider) → awaiting_rider
--   3. Un rider lo toma. rider_claim_order acepta awaiting_rider, así que
--      esto funciona y el estado sigue siendo awaiting_rider.
--   4. El rider llega al local y toca "retiré el pedido" →
--      rider_mark_picked_up exigía status = 'ready_for_pickup' exacto y
--      tiraba "No podés retirar este pedido en su estado actual".
--
-- Y no había vuelta atrás: business_mark_ready exige status = 'preparing',
-- así que el comercio tampoco podía devolverlo a ready_for_pickup. Comida
-- hecha, rider en el mostrador, pedido congelado hasta que lo destrabara
-- alguien desde el panel de Piki.
--
-- Mismo agujero por el otro camino: rider_return_order devuelve el pedido al
-- pool dejando el estado en awaiting_rider, así que el segundo rider que lo
-- tomaba chocaba con lo mismo.
--
-- awaiting_rider significa "listo y esperando a alguien que lo lleve": el
-- ready_at ya está puesto desde el paso 1. Retirar desde ahí es exactamente
-- igual de válido que desde ready_for_pickup.
CREATE OR REPLACE FUNCTION public.rider_mark_picked_up(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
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
    and status in ('ready_for_pickup'::order_status, 'awaiting_rider'::order_status)
  returning * into v_row;

  if not found then
    raise exception 'No podés retirar este pedido en su estado actual.';
  end if;
  return v_row;
end;
$function$;
