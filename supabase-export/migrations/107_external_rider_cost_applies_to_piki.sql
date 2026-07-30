-- El rider externo se descuenta lo que cobra él, no la tarifa de Piki.
--
-- Cuando entrega un rider externo —lo ponga el comercio o lo consiga Piki— no
-- se sabe de antemano cuánto cobra. Por eso el precio se carga a mano recién
-- después de consultárselo, en external_delivery_cost.
--
-- La vista usaba ese costo sólo cuando el externo era del comercio
-- (external_delivery_by = 'business'). Los que consigue Piki caían en la rama
-- de siempre y descontaban rider_payout_delivery_fee, la tarifa estándar, que
-- no es lo que ese rider se lleva de la puerta. El envío es plata de Piki
-- (migración 88): si el rider cobró menos que la tarifa, la diferencia quedó
-- en el mostrador del comercio y el comercio la debe.
--
-- Con subtotal 16.000, comisión 1.280, cargo por efectivo 1.280, envío 3.500 y
-- un rider externo de Piki que cobra 3.000:
--   El rider cobra 20.780, se descuenta 3.000 y le deja 17.780 al comercio.
--   El comercio se queda con business_payout = 14.720, así que debe 3.060:
--   comisión + cargo (2.560) más los 500 de envío que nunca salieron por la
--   puerta. Antes la vista descontaba 3.500 y daba 2.560, regalando esos 500.
--
-- Impacto sobre lo ya entregado: cero. Los únicos pedidos entregados con
-- delivery externo que entran en la cuenta (#63 y #47) son del comercio, y esa
-- rama no cambia. El primero afectado es el #77.
--
-- La rama de Mercado Pago sigue siendo sólo del comercio a propósito: ahí Piki
-- le reintegra el envío a quien entregó, y si el rider es de Piki no hay nada
-- que reintegrarle al comercio.
--
-- Ojo con el NULL: si el pedido se entrega con external_delivery_cost todavía
-- sin cargar, el descuento es 0 y el comercio queda debiendo el envío entero.
-- La vista se recalcula en vivo, así que cargar el costo después corrige el
-- saldo solo — pero conviene cargarlo al asignar el rider.

CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
WITH owed AS (
  SELECT o.business_id,
    sum(
      CASE
        WHEN o.payment_method = 'cash'::payment_method THEN o.total -
          CASE
            -- Lo que se lleva quien entrega. Para cualquier rider externo es el
            -- precio que se le consultó; para el pool de Piki, su payout.
            WHEN o.external_delivery
              THEN COALESCE(o.external_delivery_cost, 0::numeric)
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
