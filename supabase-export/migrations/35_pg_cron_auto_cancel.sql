-- El job pg_cron "piki-cancel-stale-pending-orders" ya existe y cancela
-- pedidos pending_business > 10 min. Esta migración extiende la función
-- existente para que también limpie pedidos pending_payment abandonados
-- (cliente abrió MP pero nunca completó el pago).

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
  -- Pedidos pending_business sin respuesta del comercio en 10 min.
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió a tiempo.')
    WHERE status = 'pending_business'::order_status
      AND created_at < now() - INTERVAL '10 minutes'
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
