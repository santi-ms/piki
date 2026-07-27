-- Marcar qué pedidos cobraron el envío online, para no deberle a los riders
-- envíos que ya cobraron en la puerta.
--
-- rider_payout_balances contaba TODOS los pedidos MP entregados, incluidos los
-- anteriores al cambio de modelo, donde el cliente le pagaba el envío en mano
-- al rider. Con los datos actuales eso daba $8.200 de deuda inventada.
--
-- Se resuelve igual que con commission_debtor: una marca por pedido en vez de
-- un corte por fecha. La escribe el route de la preferencia cuando incluye el
-- envío como ítem del pago, así que es un hecho sobre ese pedido y no una
-- suposición sobre cuándo ocurrió.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS delivery_charged_online boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.orders.delivery_charged_online IS
  'True si el envío se cobró dentro del pago de Mercado Pago. En ese caso Piki cobró esa plata y se la debe a quien entregó. False = el envío se pagó en la puerta.';

CREATE OR REPLACE VIEW public.rider_payout_balances
WITH (security_invoker = on) AS
WITH earned AS (
  SELECT o.rider_id, SUM(o.rider_payout_delivery_fee) AS amount
  FROM public.orders o
  WHERE o.status = 'delivered'
    AND o.payment_method = 'mercadopago'
    AND o.delivery_charged_online
    AND o.rider_id IS NOT NULL
  GROUP BY o.rider_id
),
paid AS (
  SELECT p.rider_id, SUM(p.amount) AS amount
  FROM public.rider_payouts p
  GROUP BY p.rider_id
)
SELECT
  r.id AS rider_id,
  r.user_id,
  COALESCE(earned.amount, 0) AS earned,
  COALESCE(paid.amount, 0) AS paid,
  COALESCE(earned.amount, 0) - COALESCE(paid.amount, 0) AS balance
FROM public.riders r
LEFT JOIN earned ON earned.rider_id = r.id
LEFT JOIN paid ON paid.rider_id = r.id;

GRANT SELECT ON public.rider_payout_balances TO authenticated;

-- Mismo criterio del lado del comercio: sólo se le reintegra el repartidor
-- propio en pedidos MP cuyo envío efectivamente cobró Piki. En los viejos el
-- repartidor cobró en la puerta y no hay nada que reintegrar.
CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
WITH owed AS (
  SELECT
    o.business_id,
    SUM(
      CASE
        WHEN o.payment_method = 'cash' THEN
          (o.total
            - CASE
                WHEN o.external_delivery AND o.external_delivery_by = 'business'
                THEN COALESCE(o.external_delivery_cost, 0)
                ELSE o.delivery_fee
              END)
          - o.business_payout
        WHEN o.external_delivery
             AND o.external_delivery_by = 'business'
             AND o.delivery_charged_online THEN
          - COALESCE(o.external_delivery_cost, 0)
        ELSE 0
      END
    ) AS amount
  FROM public.orders o
  WHERE o.status = 'delivered'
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
