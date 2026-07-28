-- Dos callejones sin salida del ciclo de vida del pedido.
--
-- 1) rider_return_order es la ÚNICA función del schema que pone rider_id =
--    NULL, y exige rider_id = el rider que llama. Si al rider se le muere el
--    celular o simplemente se va, el pedido queda con su nombre puesto para
--    siempre: el comercio ve "esperando que el rider retire" sin botón, Piki
--    ve "el rider lo tiene en camino" sin botón, y no hay cron que libere
--    claims viejos. La única salida era escribir SQL a mano.
--
-- 2) Desde 'preparing' en adelante el único estado terminal alcanzable es
--    'delivered'. customer_cancel_order y business_reject_order sólo aceptan
--    pedidos que todavía no arrancaron. Si el comercio se queda sin un
--    producto o el cliente llama para cancelar, las únicas salidas eran
--    dejarlo trabado o mentir con "entregado" — que en efectivo además
--    fuerza payment_status='paid' y crea un cobro que nunca existió.
--
-- Las dos se resuelven con RPCs de admin. Se elige admin y no el comercio a
-- propósito: liberar un rider o cancelar un pedido ya aceptado son decisiones
-- con plata de por medio (reembolso, liquidación) y conviene que pasen por
-- Piki. El reembolso lo dispara la server action, no la RPC, porque la
-- devolución en Mercado Pago vive del lado de Node.


-- ── 1) Liberar el pedido de un rider que abandonó ────────────────────────
CREATE OR REPLACE FUNCTION public.admin_release_order_rider(p_order_id uuid)
RETURNS orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row orders;
  v_rider uuid;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  SELECT rider_id INTO v_rider FROM orders WHERE id = p_order_id;
  IF v_rider IS NULL THEN
    RAISE EXCEPTION 'Este pedido no tiene un rider asignado.';
  END IF;

  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
     SET rider_id = NULL,
         rider_arrived_at_business_at = NULL,
         -- Vuelve al pool en el estado en que el rider lo dejó. Si ya lo había
         -- retirado, no alcanza con liberarlo: eso lo resuelve la cancelación.
         status = CASE WHEN status IN ('picked_up','in_transit')
                       THEN 'ready_for_pickup'::order_status
                       ELSE status END
   WHERE id = p_order_id
     AND status NOT IN ('delivered','cancelled','rejected_by_business')
  RETURNING * INTO v_row;

  PERFORM set_config('piki.bypass_order_guard', 'off', true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No se puede liberar un pedido ya cerrado.';
  END IF;

  -- El rider queda disponible de nuevo; si estaba offline no lo despertamos.
  UPDATE riders SET availability = 'online'
   WHERE id = v_rider AND availability = 'on_delivery';

  RETURN v_row;
END $$;

COMMENT ON FUNCTION public.admin_release_order_rider IS
  'Saca al rider de un pedido y lo devuelve al pool. Para cuando un rider toma un pedido y desaparece.';


-- ── 2) Cancelar un pedido ya aceptado ────────────────────────────────────
CREATE OR REPLACE FUNCTION public.admin_cancel_order(
  p_order_id uuid,
  p_reason text DEFAULT NULL
)
RETURNS orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
     SET status = 'cancelled'::order_status,
         cancelled_at = now(),
         rejection_reason = COALESCE(p_reason, rejection_reason),
         -- Sale del pool y libera al rider en el mismo movimiento.
         rider_id = NULL
   WHERE id = p_order_id
     AND status NOT IN ('delivered','cancelled','rejected_by_business')
  RETURNING * INTO v_row;

  PERFORM set_config('piki.bypass_order_guard', 'off', true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya está entregado o cancelado.';
  END IF;

  UPDATE riders SET availability = 'online'
   WHERE id = (SELECT rider_id FROM orders WHERE id = p_order_id)
     AND availability = 'on_delivery';

  RETURN v_row;
END $$;

COMMENT ON FUNCTION public.admin_cancel_order IS
  'Cancela un pedido en cualquier estado no terminal. El reembolso lo dispara la server action.';

REVOKE ALL ON FUNCTION public.admin_release_order_rider(uuid) FROM public, anon;
REVOKE ALL ON FUNCTION public.admin_cancel_order(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_release_order_rider(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_cancel_order(uuid, text) TO authenticated, service_role;
