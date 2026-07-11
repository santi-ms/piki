-- cancel_stale_pending_orders() cancelaba pedidos pending_business tras 10
-- minutos sin distinguir si ya estaban pagados con Mercado Pago. Como el
-- reembolso a MP requiere una llamada HTTP externa (no disponible desde
-- plpgsql sin pg_net), cancelar un pedido pagado acá lo dejaba en estado
-- cancelled con payment_status='paid' sin devolverle nada al cliente.
--
-- Ahora los pedidos pending_business ya pagados quedan fuera del
-- auto-cancel: siguen esperando respuesta del comercio (visibles en
-- /admin-piki/pedidos para seguimiento manual) en vez de cancelarse solos
-- perdiendo la plata del cliente.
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
  -- Excluye los ya pagados: cancelarlos sin reembolsar sería perder la
  -- plata del cliente sin entregarle nada a cambio.
  WITH cancelled AS (
    UPDATE orders
      SET status           = 'cancelled'::order_status,
          cancelled_at     = now(),
          rejection_reason = COALESCE(rejection_reason,
            'Cancelado automáticamente: el comercio no respondió a tiempo.')
    WHERE status = 'pending_business'::order_status
      AND payment_status <> 'paid'::payment_status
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
