
DROP POLICY IF EXISTS orders_rider_update ON public.orders;
CREATE POLICY orders_rider_update ON public.orders FOR UPDATE TO public
USING (
  rider_id IN (SELECT id FROM riders WHERE user_id = auth.uid())
  OR (rider_id IS NULL AND status = 'awaiting_rider'::order_status)
);
