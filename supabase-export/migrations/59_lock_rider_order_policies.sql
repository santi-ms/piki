-- ALTO (seguridad): las policies orders_rider_select / orders_rider_update
-- tenían la rama "(rider_id IS NULL AND status IN (preparing,ready_for_pickup,
-- awaiting_rider))" SIN referenciar auth.uid() y aplicaban a PUBLIC. Efecto:
-- cualquier cuenta registrada (registro gratis) podía (a) leer la dirección
-- exacta + notas de todos los pedidos pendientes ajenos (PII), y (b)
-- reescribir el delivery_address_snapshot de un pedido de otro para
-- redirigir la entrega (el chequeo de cercanía de rider_mark_delivered valida
-- contra el snapshot ya manipulado).
--
-- Fix:
--   1. Restringir ambas policies a authenticated y exigir que el que ve/toca
--      un pedido sin reclamar sea un rider ACTIVO real.
--   2. Extender guard_orders_workflow_columns para blindar también
--      delivery_address_snapshot, customer_notes, cash_change_for y
--      delivery_address_id contra edición por PATCH directo (solo las RPC
--      legítimas, que setean el GUC piki.bypass_order_guard, pueden tocarlas).

DROP POLICY IF EXISTS orders_rider_select ON public.orders;
CREATE POLICY orders_rider_select ON public.orders
  FOR SELECT TO authenticated
  USING (
    rider_id IN (SELECT riders.id FROM riders WHERE riders.user_id = auth.uid())
    OR (
      rider_id IS NULL
      AND status IN (
        'preparing'::order_status,
        'ready_for_pickup'::order_status,
        'awaiting_rider'::order_status
      )
      AND EXISTS (
        SELECT 1 FROM riders r
        WHERE r.user_id = auth.uid() AND r.status = 'active'::rider_status
      )
    )
  );

DROP POLICY IF EXISTS orders_rider_update ON public.orders;
CREATE POLICY orders_rider_update ON public.orders
  FOR UPDATE TO authenticated
  USING (
    rider_id IN (SELECT riders.id FROM riders WHERE riders.user_id = auth.uid())
    OR (
      rider_id IS NULL
      AND status IN (
        'preparing'::order_status,
        'ready_for_pickup'::order_status,
        'awaiting_rider'::order_status
      )
      AND EXISTS (
        SELECT 1 FROM riders r
        WHERE r.user_id = auth.uid() AND r.status = 'active'::rider_status
      )
    )
  );

CREATE OR REPLACE FUNCTION public.guard_orders_workflow_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR public.is_admin()
     OR current_setting('piki.bypass_order_guard', true) = 'on'
  THEN
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.rider_id IS DISTINCT FROM OLD.rider_id
     OR NEW.delivery_address_snapshot IS DISTINCT FROM OLD.delivery_address_snapshot
     OR NEW.delivery_address_id IS DISTINCT FROM OLD.delivery_address_id
     OR NEW.customer_notes IS DISTINCT FROM OLD.customer_notes
     OR NEW.cash_change_for IS DISTINCT FROM OLD.cash_change_for
  THEN
    RAISE EXCEPTION 'No autorizado a modificar el flujo del pedido directamente.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $function$;
