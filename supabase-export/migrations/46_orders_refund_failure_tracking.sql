-- refundOrderIfPaid (src/lib/orders/refund.ts) hasta ahora solo logueaba en
-- consola cuando el reembolso a Mercado Pago fallaba (token vencido, MP
-- caído, etc.) — el pedido quedaba cancelado/rechazado con payment_status
-- 'paid' pero sin devolverle la plata a nadie, y sin que ningún admin se
-- enterara salvo revisando logs. Agregamos dos columnas para que el panel
-- de admin-piki pueda mostrar estos casos y alguien haga el seguimiento
-- manual.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS refund_failed_at timestamptz,
  ADD COLUMN IF NOT EXISTS refund_failure_reason text;
