-- Cancela automáticamente pedidos que el comercio no respondió a tiempo
-- y pagos que quedaron incompletos.
--
-- PREREQUISITO: habilitar la extensión pg_cron desde el panel de Supabase
-- (Database → Extensions → pg_cron). Sin eso, el SELECT cron.schedule falla.
--
-- La UI del comercio muestra un countdown de 10 min y dice "se va a cancelar
-- en breve". Esta función es la que hace que eso realmente ocurra.

-- Función SECURITY DEFINER para que pueda UPDATE sin pasar por RLS.
-- Solo puede ser invocada por postgres (el cron job corre como postgres).
CREATE OR REPLACE FUNCTION public.auto_cancel_stale_orders()
RETURNS int
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count int := 0;
  v_tmp int;
BEGIN
  -- 1. Pedidos pending_business sin respuesta del comercio en 10 min.
  --    El comercio fue notificado pero no aceptó ni rechazó.
  UPDATE orders
  SET
    status        = 'cancelled'::order_status,
    cancelled_at  = now(),
    rejection_reason = 'Cancelado automáticamente: el comercio no respondió en 10 minutos.'
  WHERE
    status      = 'pending_business'::order_status
    AND created_at < now() - INTERVAL '10 minutes';

  GET DIAGNOSTICS v_tmp = ROW_COUNT;
  v_count := v_count + v_tmp;

  -- 2. Pedidos pending_payment (MP) sin confirmar en 45 min.
  --    El cliente abrió el checkout de MP pero nunca pagó o cerró la ventana.
  UPDATE orders
  SET
    status        = 'cancelled'::order_status,
    cancelled_at  = now(),
    rejection_reason = 'Cancelado automáticamente: pago no completado.'
  WHERE
    status      = 'pending_payment'::order_status
    AND created_at < now() - INTERVAL '45 minutes';

  GET DIAGNOSTICS v_tmp = ROW_COUNT;
  v_count := v_count + v_tmp;

  RETURN v_count;
END $$;

-- Solo postgres puede ejecutar esta función (el job cron corre como postgres)
REVOKE ALL ON FUNCTION public.auto_cancel_stale_orders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.auto_cancel_stale_orders() TO postgres;

-- Cron job: corre cada 2 minutos.
-- Si el job ya existe (re-run de migración), lo eliminamos antes de recrear.
SELECT cron.unschedule('auto-cancel-stale-orders') WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'auto-cancel-stale-orders'
);

SELECT cron.schedule(
  'auto-cancel-stale-orders',
  '*/2 * * * *',
  'SELECT public.auto_cancel_stale_orders()'
);
