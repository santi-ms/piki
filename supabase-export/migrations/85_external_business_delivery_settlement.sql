-- El saldo de una entrega con repartidor propio del comercio se calcula mal.
--
-- La migración 76 asumía que el comercio se queda con el envío y el cargo de
-- servicio completos, así que sólo le cobraba la comisión. En la operación real
-- es al revés: al repartidor del comercio se le paga LO QUE PIDE, y la
-- diferencia entre eso y lo que se le cobró al cliente queda para Piki. Si el
-- repartidor sale más barato que el envío, ese margen no se regala.
--
-- Fórmula correcta, para pedidos en efectivo que entregó el comercio:
--
--   debe = lo que cobró − lo que le toca − lo que le pagó al repartidor
--        = total        − business_payout − external_delivery_cost
--
-- En el pedido #47: 16.850 − 13.800 − 3.100 = −50. El comercio cobró $16.850,
-- le pagó $3.100 a su repartidor y le quedaron $13.750 de los $13.800 que le
-- tocaban, así que Piki le debe $50.
--
-- El cupón se absorbe solo: viene descontado dentro de `total`, así que baja lo
-- que el comercio debe sin que haya que restarlo aparte. Eso reemplaza el neteo
-- explícito que había puesto la migración 84 para este caso.
--
-- Sólo aplica a efectivo: en Mercado Pago el cliente paga la comida online (el
-- split ya liquidó comisión y cargo) y el comercio sólo cobra el envío en la
-- puerta, que es otro cálculo.
--
-- external_delivery_cost sin cargar cuenta como 0, o sea que el comercio debe
-- todo lo que cobró por encima de su parte. Es el default seguro: nunca asume
-- un pago al repartidor que nadie registró.

CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
WITH owed AS (
  SELECT
    o.business_id,
    SUM(
      CASE
        WHEN o.external_delivery AND o.external_delivery_by = 'business'
        THEN o.total - o.business_payout - COALESCE(o.external_delivery_cost, 0)
        ELSE o.commission_amount
      END
    ) AS amount
  FROM public.orders o
  WHERE o.status = 'delivered'
    AND o.payment_method = 'cash'
    AND o.commission_debtor = 'business'
  GROUP BY o.business_id
),
recovered AS (
  SELECT o.business_id, SUM(o.commission_debt_recovered) AS amount
  FROM public.orders o
  WHERE o.payment_method = 'mercadopago'
    AND o.payment_status = 'paid'
  GROUP BY o.business_id
),
deposits AS (
  SELECT d.business_id, SUM(d.amount) AS amount
  FROM public.business_deposits d
  GROUP BY d.business_id
)
SELECT
  b.id AS business_id,
  b.name AS business_name,
  b.slug,
  COALESCE(owed.amount, 0) AS commission_owed,
  COALESCE(recovered.amount, 0) AS recovered_via_mp,
  COALESCE(deposits.amount, 0) AS deposited,
  COALESCE(owed.amount, 0)
    - COALESCE(recovered.amount, 0)
    - COALESCE(deposits.amount, 0) AS balance
FROM public.businesses b
LEFT JOIN owed ON owed.business_id = b.id
LEFT JOIN recovered ON recovered.business_id = b.id
LEFT JOIN deposits ON deposits.business_id = b.id;

GRANT SELECT ON public.business_balances TO authenticated;
