-- El envío pasa a ser plata de Piki, y Piki le liquida a quien entrega.
--
-- Modelo anterior: el envío y el cargo de servicio los cobraba el repartidor
-- directamente del cliente. Eso dejaba un agujero imposible de cerrar con el
-- repartidor propio del comercio: cobraba en la puerta y no había forma de
-- conciliar la diferencia sin hacerlo volver al local.
--
-- Modelo nuevo:
--   · comisión + cargo de servicio  → siempre para Piki
--   · envío                          → siempre para quien entrega, pero pagado
--                                      por Piki, no cobrado en la puerta
--
-- Mercado Pago: el cliente paga todo online (subtotal + cargo + envío). El
-- marketplace_fee se lleva comisión + cargo + envío, así que el comercio cobra
-- exactamente subtotal − comisión y no queda debiendo nada. Piki le transfiere
-- el envío al rider (o al comercio, si puso su propio repartidor).
--
-- Efectivo: el repartidor cobra el total y se descuenta el envío en el acto,
-- le deja el resto al comercio, y el comercio queda debiendo comisión + cargo.
-- Esa deuda se salda sola con el recupero desde sus pedidos de MP.
--
-- ── La fórmula del saldo del comercio ────────────────────────────────────
-- Se generaliza a una sola expresión que cubre todos los casos:
--
--   debe = (lo que le quedó en la mano) − (lo que le corresponde)
--        = (total − lo que se llevó el repartidor) − business_payout
--
-- El cupón se absorbe solo (viene descontado dentro de total), el costo del
-- repartidor externo también, y el caso normal da comisión + cargo. Verificado
-- contra los cuatro escenarios.

-- ── Lo que Piki le debe a cada rider ─────────────────────────────────────
-- Espejo de rider_deposits pero al revés: ahí el rider le pagaba a Piki, acá
-- Piki le paga al rider.
CREATE TABLE IF NOT EXISTS public.rider_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL REFERENCES public.riders(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  paid_at timestamptz NOT NULL DEFAULT now(),
  reference text,
  notes text,
  recorded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rider_payouts_rider
  ON public.rider_payouts(rider_id, paid_at DESC);

ALTER TABLE public.rider_payouts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rider_payouts_own_read ON public.rider_payouts;
DROP POLICY IF EXISTS rider_payouts_admin_all ON public.rider_payouts;

CREATE POLICY rider_payouts_own_read ON public.rider_payouts
  FOR SELECT TO authenticated
  USING (rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid()));

CREATE POLICY rider_payouts_admin_all ON public.rider_payouts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Saldo a favor del rider: los envíos de sus pedidos con Mercado Pago (que el
-- cliente pagó online y cobró Piki), menos lo que ya se le transfirió.
--
-- En efectivo no entra nada: ahí el rider se descuenta el envío en el momento.
-- Lo que sí sigue viviendo en la liquidación es el reintegro de promos de
-- envío gratis, que es otro concepto.
--
-- Se usa rider_payout_delivery_fee y no delivery_fee: en las promos de envío
-- gratis el cliente paga 0 pero al rider se le debe igual.
CREATE OR REPLACE VIEW public.rider_payout_balances
WITH (security_invoker = on) AS
WITH earned AS (
  SELECT o.rider_id, SUM(o.rider_payout_delivery_fee) AS amount
  FROM public.orders o
  WHERE o.status = 'delivered'
    AND o.payment_method = 'mercadopago'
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

-- ── Saldo del comercio, fórmula general ──────────────────────────────────
CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
WITH owed AS (
  SELECT
    o.business_id,
    SUM(
      CASE
        -- Efectivo: el comercio recibió el total menos lo que se llevó quien
        -- entregó, y le corresponde business_payout. La diferencia es lo que
        -- debe (o lo que Piki le debe, si sale negativa).
        WHEN o.payment_method = 'cash' THEN
          (o.total
            - CASE
                WHEN o.external_delivery AND o.external_delivery_by = 'business'
                THEN COALESCE(o.external_delivery_cost, 0)
                ELSE o.delivery_fee
              END)
          - o.business_payout
        -- Mercado Pago: el split ya dejó al comercio con subtotal − comisión,
        -- así que no debe nada. La excepción es cuando puso su repartidor: ahí
        -- adelantó ese pago de su bolsillo y Piki se lo reintegra.
        WHEN o.external_delivery AND o.external_delivery_by = 'business' THEN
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

-- ── Registro de una transferencia a un rider ─────────────────────────────
-- Con el bypass de service_role desde el arranque: el panel de Piki llama por
-- getAdminClient() y is_admin() lee auth.uid(), que ahí es NULL (ver la
-- migración 42, que tuvo que arreglar esto mismo en cinco funciones).
CREATE OR REPLACE FUNCTION public.admin_register_rider_payout(
  p_rider_id uuid,
  p_amount numeric,
  p_paid_at timestamptz DEFAULT now(),
  p_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS rider_payouts
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_row rider_payouts;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'El monto debe ser positivo.';
  END IF;

  INSERT INTO public.rider_payouts
    (rider_id, amount, paid_at, reference, notes, recorded_by)
  VALUES
    (p_rider_id, p_amount, COALESCE(p_paid_at, now()),
     NULLIF(trim(p_reference), ''), NULLIF(trim(p_notes), ''), auth.uid())
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.admin_register_rider_payout(uuid, numeric, timestamptz, text, text)
  TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_register_rider_payout(uuid, numeric, timestamptz, text, text)
  FROM anon;
