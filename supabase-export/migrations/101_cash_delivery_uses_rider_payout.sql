-- Envío gratis + efectivo: el comercio absorbía una promoción que paga Piki.
--
-- En un pedido en efectivo el rider cobra `total` en la puerta, se descuenta su
-- envío en el acto y le deja el resto al comercio. Lo que se descuenta es
-- rider_payout_delivery_fee — así se lo dice la pantalla del pedido, y esa es
-- la plata que realmente sale del bolsillo del comercio.
--
-- La vista, en cambio, restaba delivery_fee. Los dos números coinciden en un
-- pedido normal, pero NO cuando hay envío gratis: ahí delivery_fee es 0 y
-- rider_payout_delivery_fee sigue siendo la tarifa completa, porque al rider se
-- le paga igual (la promoción la pone Piki).
--
-- Con subtotal 10.000, comisión 1.500, cargo 800, envío gratis y tarifa 3.000:
--   total = 10.800. El rider cobra 10.800, se queda 3.000, deja 7.800.
--   El comercio debería quedarse con business_payout = 8.500, así que Piki le
--   debe 700. La vista calculaba 10.800 - 0 - 8.500 = 2.300 A FAVOR de Piki:
--   le cargaba al comercio los 3.000 de la promoción.
--
-- Hoy el impacto es 0: de los pedidos en efectivo entregados, ninguno tiene las
-- dos columnas distintas — nunca se dio un envío gratis en efectivo. Este
-- cambio no mueve ningún saldo existente; evita que el primero salga mal.
--
-- La rama del repartidor propio del comercio no cambia: ahí quien entrega cobra
-- external_delivery_cost, que ya estaba contemplado.

CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
WITH owed AS (
  SELECT o.business_id,
    sum(
      CASE
        WHEN o.payment_method = 'cash'::payment_method THEN o.total -
          CASE
            WHEN o.external_delivery AND o.external_delivery_by = 'business'::text
              THEN COALESCE(o.external_delivery_cost, 0::numeric)
            -- Lo que se descuenta quien entrega es su payout, no la tarifa que
            -- se le cobró al cliente (son distintas en las promos de envío).
            ELSE COALESCE(o.rider_payout_delivery_fee, o.delivery_fee)
          END - o.business_payout
        WHEN o.external_delivery AND o.external_delivery_by = 'business'::text
             AND o.delivery_charged_online
          THEN - COALESCE(o.external_delivery_cost, 0::numeric)
        ELSE 0::numeric
      END) AS amount
   FROM orders o
  WHERE o.status = 'delivered'::order_status
    AND o.commission_debtor = 'business'::text
  GROUP BY o.business_id
), recovered AS (
  SELECT o.business_id, sum(o.commission_debt_recovered) AS amount
   FROM orders o
  WHERE o.payment_method = 'mercadopago'::payment_method
    AND o.payment_status = 'paid'::payment_status
  GROUP BY o.business_id
), deposits AS (
  SELECT d.business_id, sum(d.amount) AS amount
   FROM business_deposits d
  GROUP BY d.business_id
)
SELECT b.id AS business_id,
   b.name AS business_name,
   b.slug,
   COALESCE(owed.amount, 0::numeric) AS commission_owed,
   COALESCE(recovered.amount, 0::numeric) AS recovered_via_mp,
   COALESCE(deposits.amount, 0::numeric) AS deposited,
   COALESCE(owed.amount, 0::numeric)
     - COALESCE(recovered.amount, 0::numeric)
     - COALESCE(deposits.amount, 0::numeric) AS balance
  FROM businesses b
    LEFT JOIN owed ON owed.business_id = b.id
    LEFT JOIN recovered ON recovered.business_id = b.id
    LEFT JOIN deposits ON deposits.business_id = b.id;
