-- Sprint de hardening de seguridad. Tier 1 — críticos.
-- Reportados por la auditoría de bugs: #1, #2, #3, #5, #6, #32, #52.

-- =========================================================
-- #1 — Trigger handle_new_user no puede confiar en raw_user_meta_data
-- =========================================================
-- raw_user_meta_data es user-controlled. Un atacante con el anon key
-- puede signupar con data: { role: 'admin' } y bypassar el server
-- action. Forzamos siempre 'customer'. Las transiciones a business/
-- rider van por register_as_business/register_as_rider (SECURITY DEFINER
-- con sus propios checks).

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Usuario'),
    NEW.raw_user_meta_data->>'phone',
    'customer'::public.user_role
  );
  RETURN NEW;
END;
$$;

-- =========================================================
-- #2 — profiles SELECT restringido a partes relacionadas
-- =========================================================
DROP POLICY IF EXISTS profiles_select_public_basic ON public.profiles;

CREATE POLICY profiles_select_self_or_admin ON public.profiles
  FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR public.is_admin());

CREATE POLICY profiles_select_for_business_owner ON public.profiles
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.businesses b ON b.id = o.business_id
      WHERE b.owner_id = (SELECT auth.uid())
        AND (o.customer_id = profiles.id
             OR profiles.id IN (
               SELECT user_id FROM public.riders WHERE id = o.rider_id
             ))
    )
  );

CREATE POLICY profiles_select_for_assigned_rider ON public.profiles
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.riders r ON r.id = o.rider_id
      WHERE r.user_id = (SELECT auth.uid())
        AND o.customer_id = profiles.id
    )
  );

CREATE POLICY profiles_select_for_customer_party ON public.profiles
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.businesses b ON b.id = o.business_id
      WHERE o.customer_id = (SELECT auth.uid())
        AND b.owner_id = profiles.id
    )
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.riders r ON r.id = o.rider_id
      WHERE o.customer_id = (SELECT auth.uid())
        AND r.user_id = profiles.id
    )
  );

-- Para el check de phone duplicado en signup, que ya no puede leer
-- profiles directamente desde el cliente.
CREATE OR REPLACE FUNCTION public.phone_is_taken(p_phone text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_phone IS NULL OR trim(p_phone) = '' THEN
    RETURN false;
  END IF;
  RETURN EXISTS (SELECT 1 FROM profiles WHERE phone = p_phone);
END $$;

GRANT EXECUTE ON FUNCTION public.phone_is_taken(text) TO anon, authenticated;

-- =========================================================
-- #3 — riders SELECT restringido + anon revoke
-- =========================================================
DROP POLICY IF EXISTS riders_basic_read ON public.riders;
-- riders_own_select y riders_admin_all ya existen

CREATE POLICY riders_select_for_customer ON public.riders
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.rider_id = riders.id
        AND o.customer_id = (SELECT auth.uid())
    )
  );

CREATE POLICY riders_select_for_business_owner ON public.riders
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.businesses b ON b.id = o.business_id
      WHERE o.rider_id = riders.id
        AND b.owner_id = (SELECT auth.uid())
    )
  );

REVOKE SELECT ON public.riders FROM anon;

-- =========================================================
-- #5/#6/#52 — Guard sobre columnas financieras de orders
-- =========================================================
-- Las policies orders_*_update sin WITH CHECK ni column grants permiten
-- a un cliente/rider/comercio modificar subtotal, total, etc. directo
-- vía supabase-js. Las RPCs legítimas solo cambian status/timestamps —
-- un trigger BEFORE UPDATE bloquea cambios en columnas financieras a
-- quien no sea admin/service.

CREATE OR REPLACE FUNCTION public.guard_orders_financial_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.total IS DISTINCT FROM OLD.total
     OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
     OR NEW.commission_amount IS DISTINCT FROM OLD.commission_amount
     OR NEW.business_payout IS DISTINCT FROM OLD.business_payout
     OR NEW.discount IS DISTINCT FROM OLD.discount
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.business_id IS DISTINCT FROM OLD.business_id
  THEN
    RAISE EXCEPTION 'No autorizado a modificar montos o partes del pedido.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_orders_financial_columns_trg ON public.orders;
CREATE TRIGGER guard_orders_financial_columns_trg
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.guard_orders_financial_columns();

-- =========================================================
-- #32 — Vistas con security_invoker para que respeten RLS
-- =========================================================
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

CREATE OR REPLACE VIEW public.business_settlements_summary
WITH (security_invoker = on) AS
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

-- =========================================================
-- Quick-win indexes de performance (Sprint paralelo de audit)
-- =========================================================
CREATE INDEX IF NOT EXISTS idx_orders_unclaimed_pickups
  ON public.orders(created_at)
  WHERE rider_id IS NULL
    AND status IN ('preparing','ready_for_pickup','awaiting_rider');

CREATE INDEX IF NOT EXISTS idx_orders_business_active
  ON public.orders(business_id, created_at DESC)
  WHERE status IN (
    'pending_business','preparing','ready_for_pickup',
    'awaiting_rider','picked_up','in_transit'
  );

CREATE INDEX IF NOT EXISTS idx_orders_business_delivered
  ON public.orders(business_id, delivered_at DESC)
  WHERE status = 'delivered';

CREATE INDEX IF NOT EXISTS idx_orders_rider_delivered
  ON public.orders(rider_id, delivered_at DESC)
  WHERE status = 'delivered';

CREATE INDEX IF NOT EXISTS idx_orders_rider_cash_delivered
  ON public.orders(rider_id)
  WHERE status = 'delivered' AND payment_method = 'cash';

CREATE INDEX IF NOT EXISTS idx_products_business_available
  ON public.products(business_id)
  WHERE is_available;
