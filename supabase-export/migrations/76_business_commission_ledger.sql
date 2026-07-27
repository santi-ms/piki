-- La comisión de los pedidos en efectivo pasa a deberla el COMERCIO, no el rider.
--
-- Modelo viejo (Modelo 2, migración 27): en efectivo el rider le entregaba al
-- comercio el business_payout (subtotal − comisión), se quedaba con el envío +
-- el cargo de servicio, y le debía a Piki la comisión. Esa deuda vivía en
-- rider_balances.
--
-- Ese modelo se rompe apenas el pedido lo entrega alguien que no es rider de la
-- app: rider_balances filtra por o.rider_id = r.id, así que con rider_id NULL
-- la comisión no queda registrada como deuda de nadie y desaparece de los libros.
--
-- Modelo nuevo: el comercio le debe a Piki la comisión de todo pedido en
-- efectivo, sin importar quién lo entregó. En la calle el único cambio es que
-- el rider le entrega al comercio el SUBTOTAL COMPLETO en vez del neto.
--
-- business_payout NO cambia de significado: sigue siendo lo que el comercio
-- gana por el pedido (subtotal − comisión). Lo que cambia es cuándo y cómo lo
-- recibe: en MP ya llega neto por el split; en efectivo cobra el subtotal
-- entero y después le debe la comisión a Piki.
--
-- La deuda se cobra sola inflando el marketplace_fee de los siguientes pedidos
-- con Mercado Pago (ver commission_debt_recovered y el route de preferencia).

-- ── Quién debe la comisión de cada pedido ────────────────────────────────
-- Se fija al crear el pedido y no se toca más. Los pedidos históricos quedan
-- en 'rider', así las deudas actuales de los riders sobreviven intactas y
-- saldables — sin cortes por fecha, cada pedido dice de quién es su deuda.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS commission_debtor text NOT NULL DEFAULT 'rider';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_commission_debtor_check'
  ) THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_commission_debtor_check
      CHECK (commission_debtor IN ('rider', 'business'));
  END IF;
END $$;

COMMENT ON COLUMN public.orders.commission_debtor IS
  'Quién le debe a Piki la comisión de este pedido en efectivo: rider (modelo viejo) o business (modelo actual). Fijado al crear el pedido.';

-- Cuánta deuda previa del comercio absorbió el marketplace_fee de este pedido
-- MP. Se calcula al crear la preferencia y sólo cuenta contra el saldo cuando
-- el pago queda confirmado (payment_status = 'paid'); si el pago no se
-- concreta, la deuda sigue intacta. Un reembolso lo vuelve a 0.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS commission_debt_recovered numeric(10,2) NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.orders.commission_debt_recovered IS
  'Deuda de comisión del comercio recuperada dentro del marketplace_fee de este pedido MP. Sólo cuenta con payment_status = paid.';

CREATE INDEX IF NOT EXISTS idx_orders_commission_debt
  ON public.orders (business_id, commission_debtor, payment_method, status);

-- ── Depósitos del comercio ───────────────────────────────────────────────
-- Vía de escape manual: el recupero automático por MP cubre el caso normal,
-- pero los comercios settles_via_platform no tienen marketplace_fee que inflar
-- (Piki ya cobra todo y les liquida por afuera) y siempre puede aparecer una
-- transferencia suelta que haya que registrar.
CREATE TABLE IF NOT EXISTS public.business_deposits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  amount numeric NOT NULL CHECK (amount > 0),
  paid_at timestamptz NOT NULL DEFAULT now(),
  reference text,
  notes text,
  recorded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_deposits_business
  ON public.business_deposits(business_id, paid_at DESC);

ALTER TABLE public.business_deposits ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS business_deposits_own_read ON public.business_deposits;
DROP POLICY IF EXISTS business_deposits_admin_all ON public.business_deposits;

CREATE POLICY business_deposits_own_read ON public.business_deposits
  FOR SELECT TO authenticated
  USING (
    business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
  );

CREATE POLICY business_deposits_admin_all ON public.business_deposits
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ── Saldo del comercio con Piki ──────────────────────────────────────────
-- Espeja rider_balances. commission_owed sólo cuenta pedidos entregados y en
-- efectivo cuyo deudor es el comercio; recovered es lo que ya se cobró solo
-- dentro del marketplace_fee de pedidos MP pagados.
CREATE OR REPLACE VIEW public.business_balances
WITH (security_invoker = on) AS
SELECT
  b.id AS business_id,
  b.name AS business_name,
  b.slug,
  COALESCE((
    SELECT SUM(o.commission_amount)
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.status = 'delivered'
      AND o.payment_method = 'cash'
      AND o.commission_debtor = 'business'
  ), 0) AS commission_owed,
  COALESCE((
    SELECT SUM(o.commission_debt_recovered)
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.payment_method = 'mercadopago'
      AND o.payment_status = 'paid'
  ), 0) AS recovered_via_mp,
  COALESCE((
    SELECT SUM(d.amount) FROM public.business_deposits d WHERE d.business_id = b.id
  ), 0) AS deposited,
  COALESCE((
    SELECT SUM(o.commission_amount)
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.status = 'delivered'
      AND o.payment_method = 'cash'
      AND o.commission_debtor = 'business'
  ), 0)
  - COALESCE((
    SELECT SUM(o.commission_debt_recovered)
    FROM public.orders o
    WHERE o.business_id = b.id
      AND o.payment_method = 'mercadopago'
      AND o.payment_status = 'paid'
  ), 0)
  - COALESCE((
    SELECT SUM(d.amount) FROM public.business_deposits d WHERE d.business_id = b.id
  ), 0) AS balance
FROM public.businesses b;

GRANT SELECT ON public.business_balances TO authenticated;

-- ── El ledger de riders deja de crecer ───────────────────────────────────
-- Mismo cálculo de siempre pero acotado a los pedidos cuyo deudor es el rider.
-- Lo que ya deben hoy queda intacto; los pedidos nuevos no suman más.
CREATE OR REPLACE VIEW public.rider_balances
WITH (security_invoker = on) AS
SELECT
  r.id AS rider_id,
  r.user_id,
  COALESCE((
    SELECT SUM(o.commission_amount)
    FROM public.orders o
    WHERE o.rider_id = r.id
      AND o.status = 'delivered'
      AND o.payment_method = 'cash'
      AND o.commission_debtor = 'rider'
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
      AND o.commission_debtor = 'rider'
  ), 0)
  - COALESCE((
    SELECT SUM(d.amount) FROM public.rider_deposits d WHERE d.rider_id = r.id
  ), 0) AS balance
FROM public.riders r;

GRANT SELECT ON public.rider_balances TO authenticated;

-- ── ¿El comercio se pasó del límite de deuda? ────────────────────────────
-- Pasado el umbral se le cortan los pedidos en efectivo (no todos): sigue
-- operando por Mercado Pago, que es justo el canal por el que la deuda se
-- cobra sola. Se autocorrige sin cortarle la venta.
CREATE OR REPLACE FUNCTION public.business_is_debt_blocked(p_business_id uuid)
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
  FROM platform_settings WHERE key = 'business_debt_block_threshold';
  IF v_threshold IS NULL THEN v_threshold := 25000; END IF;

  SELECT balance INTO v_balance FROM business_balances WHERE business_id = p_business_id;
  RETURN COALESCE(v_balance, 0) > v_threshold;
END $$;

GRANT EXECUTE ON FUNCTION public.business_is_debt_blocked(uuid) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.business_is_debt_blocked(uuid) FROM anon;

-- ── Registro manual de un depósito del comercio ──────────────────────────
CREATE OR REPLACE FUNCTION public.admin_register_business_deposit(
  p_business_id uuid,
  p_amount numeric,
  p_paid_at timestamptz DEFAULT now(),
  p_reference text DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS business_deposits
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_row business_deposits;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'El monto debe ser positivo.';
  END IF;

  INSERT INTO public.business_deposits
    (business_id, amount, paid_at, reference, notes, recorded_by)
  VALUES
    (p_business_id, p_amount, COALESCE(p_paid_at, now()),
     NULLIF(trim(p_reference), ''), NULLIF(trim(p_notes), ''), auth.uid())
  RETURNING * INTO v_row;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.admin_register_business_deposit(uuid, numeric, timestamptz, text, text)
  TO authenticated;
REVOKE EXECUTE ON FUNCTION public.admin_register_business_deposit(uuid, numeric, timestamptz, text, text)
  FROM anon;

-- ── Settings ─────────────────────────────────────────────────────────────
INSERT INTO public.platform_settings (key, value, description) VALUES
  ('commission_model', '"business"'::jsonb,
   'Quién le debe a Piki la comisión de los pedidos en efectivo nuevos: "business" (actual) o "rider" (modelo viejo).'),
  ('business_debt_block_threshold', '25000'::jsonb,
   'Si el saldo del comercio supera este monto, deja de poder recibir pedidos en efectivo hasta saldar. Sigue operando por Mercado Pago.'),
  ('commission_recovery_rate', '1'::jsonb,
   'Porción de la deuda del comercio que se recupera en cada pedido MP (1 = 100%). El tope real siempre es el margen que el pedido puede absorber.')
ON CONFLICT (key) DO NOTHING;
