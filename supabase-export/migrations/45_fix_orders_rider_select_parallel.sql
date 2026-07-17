-- orders_rider_select nunca se actualizó cuando el flujo paralelo (migración
-- 24) le permitió a un rider reclamar pedidos en 'preparing' / 'ready_for_pickup',
-- no solo 'awaiting_rider'. La política de SELECT seguía dejando ver
-- únicamente pedidos sin asignar en estado 'awaiting_rider' — un estado que
-- ningún flujo real de la app asigna hoy (business_request_rider no se llama
-- desde ningún lado). Efecto: getAvailablePickups() nunca devolvía filas para
-- un pedido real, la lista de "pedidos disponibles" del rider quedaba
-- siempre vacía. La igualamos a orders_rider_update (migración 24).
DROP POLICY IF EXISTS orders_rider_select ON public.orders;
CREATE POLICY orders_rider_select ON public.orders
  FOR SELECT
  USING (
    rider_id IN (SELECT riders.id FROM riders WHERE riders.user_id = auth.uid())
    OR (
      rider_id IS NULL
      AND status IN (
        'preparing'::order_status,
        'ready_for_pickup'::order_status,
        'awaiting_rider'::order_status
      )
    )
  );
