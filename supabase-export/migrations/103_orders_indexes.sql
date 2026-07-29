-- Tres índices que faltan en orders.
--
-- 1) mercadopago_payment_id: el webhook de Mercado Pago busca por esta columna
--    en CADA notificación para no procesar dos veces el mismo pago, y no había
--    ningún índice — seq scan por pago. Se crea UNIQUE parcial, que además
--    convierte en imposible el doble registro del mismo payment_id: la
--    idempotencia deja de depender solo del código de la ruta.
--    Verificado antes de crearlo: 12 pagos, 12 valores distintos.
--
-- 2) (business_id, created_at DESC): existe la versión parcial para pedidos
--    activos y otra por delivered_at, pero el historial completo del comercio
--    —que es lo que abre en su panel— no tiene ninguno que sirva.
--
-- 3) (customer_id, created_at DESC): había índice por customer_id solo, sin la
--    fecha, así que "Mis pedidos" ordena en memoria.
--
-- Sin CONCURRENTLY a propósito: la tabla tiene 41 filas y el lock dura
-- milisegundos. Cuando orders esté en el orden del millón de filas, cualquier
-- índice nuevo sobre esta tabla va con CONCURRENTLY y fuera de transacción.

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_mp_payment_id
  ON public.orders (mercadopago_payment_id)
  WHERE mercadopago_payment_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_business_created
  ON public.orders (business_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_customer_created
  ON public.orders (customer_id, created_at DESC);
