-- Un rider activo veía el pool de pedidos de las TRES ciudades.
--
-- orders_rider_select deja leer cualquier pedido sin tomar en preparing /
-- ready_for_pickup / awaiting_rider con sólo estar activo, sin mirar la ciudad.
-- Como esas filas incluyen customer_phone y delivery_address_snapshot, un
-- rider de Oberá podía leer teléfonos y domicilios de clientes de El Dorado y
-- Paso de los Libres sin tomar un solo pedido.
--
-- El pool pasa a acotarse a la ciudad del rider, que es el mismo criterio que
-- ya aplican rider_claim_order y getAvailablePickups: lo que se ve es lo que
-- se puede tomar.
--
-- La rama de "mis pedidos" (rider_id = el mío) queda SIN filtro de ciudad a
-- propósito: un rider que ya tomó un pedido tiene que poder seguir operándolo
-- aunque después cambie de ciudad, o quedaría con un pedido en la mano y sin
-- acceso a él.
--
-- Verificado antes de aplicar: 23 riders, ninguno con city_id NULL, así que el
-- filtro no deja a nadie sin pool.
--
-- Lo que este cambio NO resuelve: dentro de su propia ciudad, el rider sigue
-- pudiendo leer customer_phone de pedidos que no tomó, porque RLS filtra filas
-- y no columnas. Cerrarlo requiere sacar el pool de la policy y servirlo por
-- una RPC que devuelva sólo lo necesario para decidir (zona y distancia, sin
-- teléfono ni dirección exacta). Queda anotado, es un cambio de otra escala.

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
        SELECT 1
          FROM public.riders r
          JOIN public.businesses b ON b.id = orders.business_id
         WHERE r.user_id = auth.uid()
           AND r.status = 'active'::rider_status
           AND b.city_id = r.city_id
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
        SELECT 1
          FROM public.riders r
          JOIN public.businesses b ON b.id = orders.business_id
         WHERE r.user_id = auth.uid()
           AND r.status = 'active'::rider_status
           AND b.city_id = r.city_id
      )
    )
  );
