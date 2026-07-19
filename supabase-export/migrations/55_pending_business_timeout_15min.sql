-- El comercio tenía solo 10 minutos para aceptar un pedido inmediato antes
-- de que se cancele solo — poco tiempo real para alguien atendiendo el
-- local. Se extiende a 15 minutos. El resto de la función (pedidos
-- programados, y el timeout de 45 min para pagos MP sin confirmar) queda
-- igual.

CREATE OR REPLACE FUNCTION public.cancel_stale_pending_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count int := 0;
  v_tmp   int;
BEGIN
  -- Pedidos pending_business inmediatos sin respuesta del comercio en 15 min.
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió a tiempo.')
    WHERE status = 'pending_business'::order_status
      AND NOT is_scheduled
      AND created_at < now() - INTERVAL '15 minutes'
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  -- Pedidos pending_business PROGRAMADOS: el comercio tiene hasta el
  -- horario programado (no un timeout fijo desde la creación) para
  -- aceptarlos.
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió antes del horario programado.')
    WHERE status = 'pending_business'::order_status
      AND is_scheduled
      AND scheduled_for < now()
    RETURNING id
  )
  SELECT count(*) INTO v_tmp FROM cancelled;
  v_count := v_count + v_tmp;

  -- Pedidos pending_payment (MP) sin confirmar en 45 min.
  -- El cliente inició el checkout de MP pero nunca pagó.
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
END $$;
