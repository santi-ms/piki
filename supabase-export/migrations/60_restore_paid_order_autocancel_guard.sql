-- ALTO (bug de plata): la migración 45_scheduled reescribió
-- cancel_stale_pending_orders() y perdió la guarda "payment_status <> 'paid'"
-- que había puesto la migración 38. Efecto: un pedido PAGADO por Mercado Pago
-- que el comercio no acepta a tiempo se cancela solo con payment_status='paid'
-- y SIN reembolso (plpgsql no puede llamar a la API de refund de MP). El
-- cliente paga y no recibe nada. Además el front (pending-order-banner) ya
-- asume que los pagados no se auto-cancelan (no les muestra countdown), así
-- que front y back quedaron en desacuerdo.
--
-- Fix: excluir los pedidos ya pagados de las dos cláusulas de auto-cancel de
-- pending_business (la inmediata de 15 min y la de pedidos programados). Los
-- pagados que el comercio no acepta quedan visibles en /admin-piki/pedidos
-- para seguimiento manual en vez de cancelarse perdiendo la plata del cliente.
-- La cláusula de pending_payment (45 min) queda igual: esos nunca se pagaron.
CREATE OR REPLACE FUNCTION public.cancel_stale_pending_orders()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_count int := 0;
  v_tmp   int;
BEGIN
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió a tiempo.')
    WHERE status = 'pending_business'::order_status
      AND payment_status <> 'paid'::payment_status
      AND NOT is_scheduled
      AND created_at < now() - INTERVAL '15 minutes'
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió antes del horario programado.')
    WHERE status = 'pending_business'::order_status
      AND payment_status <> 'paid'::payment_status
      AND is_scheduled
      AND scheduled_for < now()
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = 'Cancelado automáticamente: pago no completado.'
    WHERE status = 'pending_payment'::order_status
      AND created_at < now() - INTERVAL '45 minutes'
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  RETURN v_count;
END $function$;
