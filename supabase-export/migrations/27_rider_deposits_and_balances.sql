-- Sprint 4 — Liquidación (Modelo 2: rider paga al comercio al retirar,
-- deposita solo la comisión a Piki).
--
-- Cada pedido en efectivo entregado genera implícitamente una deuda del
-- rider con Piki por el monto de commission_amount. El comercio cobra al
-- toque del rider y no figura como pendiente para Piki.

-- Depósitos hechos por el rider para saldar comisiones.
CREATE TABLE IF NOT EXISTS public.rider_deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL REFERENCES public.riders(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  paid_at timestamptz NOT NULL DEFAULT now(),
  reference text,
  notes text,
  recorded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rider_deposits_rider
  ON public.rider_deposits(rider_id, paid_at DESC);

ALTER TABLE public.rider_deposits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rider_deposits_own_read ON public.rider_deposits;
DROP POLICY IF EXISTS rider_deposits_admin_all ON public.rider_deposits;

CREATE POLICY rider_deposits_own_read ON public.rider_deposits
  FOR SELECT TO authenticated
  USING (
    rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid())
  );

CREATE POLICY rider_deposits_admin_all ON public.rider_deposits
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Vista de saldo neto del rider.
CREATE OR REPLACE VIEW public.rider_balances AS
SELECT
  r.id AS rider_id,
  r.user_id,
  COALESCE((
    SELECT SUM(o.commission_amount)
    FROM public.orders o
    WHERE o.rider_id = r.id
      AND o.status = 'delivered'
      AND o.payment_method = 'cash'
  ), 0) AS commission_owed,
  COALESCE((
    SELECT SUM(d.amount) FROM public.rider_deposits d WHERE d.rider_id = r.id
  ), 0) AS deposited,
  COALESCE((
    SELECT SUM(o.commission_amount)
    FROM public.orders o
    WHERE o.rider_id = r.id
      AND o.status = 'delivered'
      AND o.payment_method = 'cash'
  ), 0)
  - COALESCE((
    SELECT SUM(d.amount) FROM public.rider_deposits d WHERE d.rider_id = r.id
  ), 0) AS balance
FROM public.riders r;

GRANT SELECT ON public.rider_balances TO authenticated;

-- Vista de totales por comercio (sirve para reportes y panel admin).
CREATE OR REPLACE VIEW public.business_settlements_summary AS
SELECT
  b.id AS business_id,
  b.name AS business_name,
  b.slug,
  COALESCE(SUM(o.business_payout) FILTER (
    WHERE o.status = 'delivered'
  ), 0) AS total_settled_lifetime,
  COALESCE(SUM(o.business_payout) FILTER (
    WHERE o.status = 'delivered' AND o.delivered_at >= date_trunc('month', now())
  ), 0) AS total_settled_month,
  COALESCE(SUM(o.business_payout) FILTER (
    WHERE o.status = 'delivered' AND o.delivered_at >= date_trunc('day', now())
  ), 0) AS total_settled_today,
  COALESCE(COUNT(*) FILTER (
    WHERE o.status = 'delivered'
  ), 0) AS delivered_count_lifetime
FROM public.businesses b
LEFT JOIN public.orders o ON o.business_id = b.id
GROUP BY b.id, b.name, b.slug;

GRANT SELECT ON public.business_settlements_summary TO authenticated;

-- Umbral default de bloqueo de rider por deuda.
INSERT INTO public.platform_settings (key, value, description)
VALUES (
  'rider_debt_block_threshold',
  '10000'::jsonb,
  'Si el saldo del rider supera este monto, no puede tomar nuevos pedidos hasta depositar.'
)
ON CONFLICT (key) DO NOTHING;

-- Admin registra un depósito recibido del rider.
CREATE OR REPLACE FUNCTION public.admin_register_rider_deposit(
  p_rider_id uuid,
  p_amount numeric,
  p_paid_at timestamptz DEFAULT now(),
  p_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS rider_deposits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row rider_deposits;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'El monto debe ser positivo.';
  END IF;

  INSERT INTO public.rider_deposits (rider_id, amount, paid_at, reference, notes, recorded_by)
  VALUES (p_rider_id, p_amount, COALESCE(p_paid_at, now()),
          NULLIF(trim(p_reference),''), NULLIF(trim(p_notes),''), auth.uid())
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.admin_register_rider_deposit(uuid, numeric, timestamptz, text, text)
  TO authenticated;

-- Helper: ¿el rider está bloqueado por deuda?
CREATE OR REPLACE FUNCTION public.rider_is_debt_blocked(p_rider_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_threshold numeric;
  v_balance numeric;
BEGIN
  SELECT (value)::numeric INTO v_threshold
  FROM platform_settings WHERE key = 'rider_debt_block_threshold';
  IF v_threshold IS NULL THEN v_threshold := 10000; END IF;

  SELECT balance INTO v_balance FROM rider_balances WHERE rider_id = p_rider_id;
  RETURN COALESCE(v_balance, 0) > v_threshold;
END $$;

GRANT EXECUTE ON FUNCTION public.rider_is_debt_blocked(uuid) TO authenticated;

-- Actualizo rider_claim_order: bloquea al rider que pasó el umbral.
CREATE OR REPLACE FUNCTION public.rider_claim_order(p_order_id uuid)
RETURNS orders LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE
  v_rider_id uuid;
  v_row orders;
BEGIN
  SELECT id INTO v_rider_id FROM riders
  WHERE user_id = auth.uid() AND status = 'active';
  IF v_rider_id IS NULL THEN
    RAISE EXCEPTION 'Tu cuenta de rider no está activa.';
  END IF;

  IF public.rider_is_debt_blocked(v_rider_id) THEN
    RAISE EXCEPTION 'Tu saldo pendiente supera el límite. Depositá antes de tomar más pedidos.';
  END IF;

  UPDATE orders
  SET rider_id = v_rider_id
  WHERE id = p_order_id
    AND status IN ('preparing'::order_status, 'ready_for_pickup'::order_status, 'awaiting_rider'::order_status)
    AND rider_id IS NULL
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Este pedido ya fue tomado por otro rider o no está disponible.';
  END IF;

  RETURN v_row;
END $$;
