-- El externo que consigue Piki deja el TOTAL en el local, no el total menos
-- lo suyo. Rige para los pedidos nuevos; los viejos quedan como estaban.
--
-- La 107 asumió que todo repartidor externo se autofinancia: se descuenta su
-- envío al retirar y le deja el resto al comercio. Es cierto para el externo
-- que pone el comercio, pero no para el que consigue Piki: ahí el precio se
-- sabe recién cuando el viaje TERMINA, así que al retirar no hay número con
-- el que descontarse. El repartidor deja el total completo, el comercio queda
-- debiendo todo, y Piki le paga al repartidor por afuera.
--
-- Con eso external_delivery_cost significa dos cosas distintas según quién
-- consiguió al repartidor:
--   · external_delivery_by = 'business' → lo que se descontó en la puerta. Se
--     resta de la deuda: esa plata nunca llegó al mostrador.
--   · external_delivery_by = 'piki'     → lo que Piki le paga al repartidor.
--     NO se resta de la deuda (el comercio recibió el total) y sale de la
--     ganancia de Piki, que es donde corresponde. De eso ya se encarga
--     orderMargin() en el front, que descuenta este mismo campo.
--
-- POR QUÉ EL CORTE POR FECHA. Cuatro pedidos en efectivo ya entregados tienen
-- externo de Piki, y en tres de ellos el costo cargado dice que el repartidor
-- SÍ se descontó lo suyo en el local — que es como se operó hasta ahora.
-- Aplicarles la regla nueva les subiría la deuda por plata que nunca pasó por
-- su mostrador: #77 de 3.060 a 6.060, #97 de 1.496 a 3.366 y #102 de 1.320 a
-- 2.970, o sea 6.520 repartidos entre tres comercios que ya cerraron esos
-- pedidos. Decisión de Santino: no se les toca la deuda.
--
-- El corte va al 2026-08-10 00:00 (hora argentina) y no en el último pedido
-- viejo porque el #122 es el primero operado con el modelo nuevo y da lo
-- mismo con las dos fórmulas (su costo está en 0). Incluirlo importa igual:
-- cuando se le cargue lo que cobró la moto (3.100), la regla vieja le bajaría
-- la deuda a SU'SABOR de 3.800 a 700 y esa plata quedaría en el mostrador sin
-- que nadie la reclame.
--
-- Ejemplo del #122: total 10.700, business_payout 6.900, envío cobrado 3.450,
-- la moto cobró 3.100. El comercio recibe 10.700 y debe 3.800. Piki cobra
-- 3.800, paga 3.100 y le quedan 700: comisión 600 + cargo 750 + 350 de margen
-- del envío − 1.000 del cupón.

CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
WITH owed AS (
  SELECT o.business_id,
    sum(
      CASE
        WHEN o.payment_method = 'cash'::payment_method THEN o.total -
          CASE
            -- Externo del comercio: se descontó lo suyo al retirar.
            WHEN o.external_delivery AND o.external_delivery_by = 'business'::text
              THEN COALESCE(o.external_delivery_cost, 0::numeric)
            -- Externo de Piki, modelo nuevo: dejó el total, no se descontó nada.
            WHEN o.external_delivery AND o.external_delivery_by = 'piki'::text
              AND o.created_at >= '2026-08-10 00:00:00-03'::timestamptz
              THEN 0::numeric
            -- Externo de Piki anterior al corte: se operó autofinanciándose.
            WHEN o.external_delivery AND o.external_delivery_by = 'piki'::text
              THEN COALESCE(o.external_delivery_cost, 0::numeric)
            -- Rider del pool: cobra su envío en la puerta.
            ELSE COALESCE(o.rider_payout_delivery_fee, o.delivery_fee)
          END - o.business_payout
        WHEN o.external_delivery AND o.external_delivery_by = 'business'::text AND o.delivery_charged_online
          THEN - COALESCE(o.external_delivery_cost, 0::numeric)
        ELSE 0::numeric
      END) AS amount
  FROM orders o
  WHERE o.status = 'delivered'::order_status AND o.commission_debtor = 'business'::text
  GROUP BY o.business_id
), recovered AS (
  SELECT o.business_id,
    sum(o.commission_debt_recovered) AS amount
  FROM orders o
  WHERE o.payment_method = 'mercadopago'::payment_method AND o.payment_status = 'paid'::payment_status
  GROUP BY o.business_id
), deposits AS (
  SELECT d.business_id,
    sum(d.amount) AS amount
  FROM business_deposits d
  GROUP BY d.business_id
)
SELECT b.id AS business_id,
  b.name AS business_name,
  b.slug,
  COALESCE(owed.amount, 0::numeric) AS commission_owed,
  COALESCE(recovered.amount, 0::numeric) AS recovered_via_mp,
  COALESCE(deposits.amount, 0::numeric) AS deposited,
  COALESCE(owed.amount, 0::numeric) - COALESCE(recovered.amount, 0::numeric) - COALESCE(deposits.amount, 0::numeric) AS balance
FROM businesses b
  LEFT JOIN owed ON owed.business_id = b.id
  LEFT JOIN recovered ON recovered.business_id = b.id
  LEFT JOIN deposits ON deposits.business_id = b.id;
