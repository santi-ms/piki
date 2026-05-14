-- The orders_rider_update policy hardcoded status='awaiting_rider' for
-- the claim case. With the parallel flow a rider can also claim
-- 'preparing' / 'ready_for_pickup' orders, so the policy has to allow
-- those too — otherwise the UPDATE inside rider_claim_order returns
-- zero rows and the rider sees "ya fue tomado por otro rider".
DROP POLICY IF EXISTS orders_rider_update ON public.orders;
CREATE POLICY orders_rider_update ON public.orders
  FOR UPDATE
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
