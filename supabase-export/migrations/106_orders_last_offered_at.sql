-- Marca de cuándo se le ofreció un pedido a los riders por última vez.
--
-- Hasta ahora el pool se anunciaba UNA sola vez, en el momento en que el
-- comercio aceptaba, y nunca más. Eso dejaba dos agujeros:
--
--  1. Un pedido programado se anuncia el día que el comercio lo acepta —
--     cuando todavía faltan días y ningún rider lo puede tomar. Cuando llega
--     su hora y sí es reclamable, no vuelve a avisar: sólo lo encuentra quien
--     casualmente esté mirando la pantalla.
--
--  2. Si en ese momento no había ningún rider online, el aviso se pierde. El
--     rider que se conecta cinco minutos después no se entera nunca, y el
--     pedido se enfría esperando a alguien que ya está disponible.
--
-- Con esta columna, el barrido que ya corre cada minuto puede volver a
-- ofrecer los pedidos que siguen sin repartidor, respetando un intervalo para
-- no convertirse en spam.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS last_offered_at timestamptz;

COMMENT ON COLUMN public.orders.last_offered_at IS
  'Última vez que el pedido se anunció a los riders. La escribe notifyRidersNewPickup.';

-- Los pedidos que ya están en el pool no se re-anuncian de golpe al desplegar:
-- se los toma como recién ofrecidos y el barrido los agarra en su próximo turno.
UPDATE public.orders
   SET last_offered_at = COALESCE(accepted_at, created_at)
 WHERE last_offered_at IS NULL;

-- El barrido busca por estos tres criterios juntos.
CREATE INDEX IF NOT EXISTS idx_orders_reoffer
  ON public.orders (last_offered_at)
  WHERE rider_id IS NULL
    AND status = ANY (ARRAY['preparing'::order_status,
                            'ready_for_pickup'::order_status,
                            'awaiting_rider'::order_status]);
