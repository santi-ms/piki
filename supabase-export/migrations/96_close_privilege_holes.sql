-- Tres agujeros de escalada de privilegios, todos del mismo patrón: guards que
-- enumeran las columnas que existían el día que se escribieron, y cada columna
-- nueva nace desprotegida.
--
--   A) riders: el guard de status es BEFORE UPDATE, no hay ninguno de INSERT.
--   B) orders: 9 columnas de plata del modelo nuevo no están en ningún guard.
--   C) businesses: commission_rate_bonus (mig. 73) y el rating quedaron afuera.
--
-- Los tres son explotables con una cuenta común y la anon key, que es pública.


-- ── A) Nadie se auto-aprueba como rider ──────────────────────────────────
-- riders_own_insert sólo valida user_id = auth.uid(); el status va libre. Un
-- INSERT con status='active' saltea register_as_rider entero (sin DNI, sin
-- licencia, sin aprobación) y habilita tomar pedidos reales y cobrar el
-- efectivo en la puerta. Forzamos los valores seguros en vez de rechazar,
-- para no romper ningún alta legítima.
CREATE OR REPLACE FUNCTION public.guard_riders_insert()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  NEW.status := 'pending_approval'::rider_status;
  NEW.availability := 'offline'::rider_availability;
  NEW.total_deliveries := 0;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_riders_insert_trg ON public.riders;
CREATE TRIGGER guard_riders_insert_trg
  BEFORE INSERT ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.guard_riders_insert();


-- ── B) Las columnas de plata de orders ───────────────────────────────────
-- authenticated tiene UPDATE sobre orders a nivel tabla, y las políticas no
-- tienen WITH CHECK: deciden QUÉ FILAS podés tocar, no qué columnas. Con eso,
-- un rider hacía PATCH sobre un pedido suyo poniendo rider_payout_delivery_fee
-- en lo que quisiera, y la liquidación se lo mostraba a Piki como deuda.
--
-- IMPORTANTE para el futuro: toda columna de plata que se agregue a orders va
-- en esta lista. Si no, nace escribible por el cliente.
CREATE OR REPLACE FUNCTION public.guard_orders_financial_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.is_admin()
     OR current_setting('piki.bypass_order_guard', true) = 'on'
  THEN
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
     -- Columnas del modelo de comisión y envío nuevo (migraciones 57 a 89):
     OR NEW.rider_payout_delivery_fee IS DISTINCT FROM OLD.rider_payout_delivery_fee
     OR NEW.cash_service_fee IS DISTINCT FROM OLD.cash_service_fee
     OR NEW.commission_debt_recovered IS DISTINCT FROM OLD.commission_debt_recovered
     OR NEW.commission_debtor IS DISTINCT FROM OLD.commission_debtor
     OR NEW.business_coupon_reimbursement IS DISTINCT FROM OLD.business_coupon_reimbursement
     OR NEW.business_coupon_reimbursed_at IS DISTINCT FROM OLD.business_coupon_reimbursed_at
     OR NEW.external_delivery_cost IS DISTINCT FROM OLD.external_delivery_cost
     OR NEW.external_delivery_by IS DISTINCT FROM OLD.external_delivery_by
     OR NEW.delivery_charged_online IS DISTINCT FROM OLD.delivery_charged_online
  THEN
    RAISE EXCEPTION 'No autorizado a modificar montos o partes del pedido.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

-- El guard nuevo alcanza a external_delivery_cost, y esta RPC —la vía legítima
-- para que el comercio corrija lo que le cobró su repartidor— es la única que
-- la escribe sin bypass. Se lo agregamos para que siga funcionando: la
-- autorización real la sigue dando la RLS de orders (el comercio sólo alcanza
-- sus propios pedidos) más los filtros de la propia función.
CREATE OR REPLACE FUNCTION public.business_update_external_rider_cost(
  p_order_id uuid,
  p_cost numeric
)
RETURNS orders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row orders;
BEGIN
  IF p_cost IS NULL OR p_cost < 0 THEN
    RAISE EXCEPTION 'El costo del repartidor no puede ser negativo.';
  END IF;

  PERFORM set_config('piki.bypass_order_guard', 'on', true);

  UPDATE orders
  SET external_delivery_cost = p_cost
  WHERE id = p_order_id
    AND external_delivery
    AND external_delivery_by = 'business'
    AND status NOT IN ('cancelled'::order_status,
                       'rejected_by_business'::order_status)
  RETURNING * INTO v_row;

  PERFORM set_config('piki.bypass_order_guard', 'off', true);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sólo podés corregir el costo de un pedido que despachaste con tu propio repartidor.';
  END IF;
  RETURN v_row;
END $$;


-- ── C) La comisión y el rating del comercio ──────────────────────────────
-- guard_businesses_admin_columns protegía status, commission_rate,
-- commission_rate_bonus_until y admin_paused, pero NO commission_rate_bonus
-- (la columna nueva de la mig. 73, que es la tarifa que realmente se aplica
-- durante los 3 meses bonificados) ni el rating. Con el GRANT UPDATE a nivel
-- tabla, el dueño se ponía commission_rate_bonus = 0 y Piki dejaba de cobrarle
-- comisión, y de paso se autoasignaba 5 estrellas y el primer lugar del home.
-- El rating lo escribe refresh_business_rating, que es SECURITY DEFINER pero
-- se dispara por trigger cuando un CLIENTE califica: ahí auth.uid() sigue
-- siendo el del cliente, así que sin este bypass el guard cortaría todas las
-- calificaciones. Mismo mecanismo que usan las RPCs de pedidos.
CREATE OR REPLACE FUNCTION public.refresh_business_rating()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_business_id uuid := COALESCE(NEW.business_id, OLD.business_id);
BEGIN
  PERFORM set_config('piki.bypass_business_guard', 'on', true);
  UPDATE businesses b SET
    rating_avg = (
      SELECT ROUND(AVG(business_stars)::numeric, 2) FROM ratings
      WHERE business_id = v_business_id AND business_stars IS NOT NULL
    ),
    rating_count = (
      SELECT COUNT(*) FROM ratings
      WHERE business_id = v_business_id AND business_stars IS NOT NULL
    )
  WHERE b.id = v_business_id;
  PERFORM set_config('piki.bypass_business_guard', 'off', true);
  RETURN NULL;
END $$;

CREATE OR REPLACE FUNCTION public.guard_businesses_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL
     OR public.is_admin()
     OR current_setting('piki.bypass_business_guard', true) = 'on'
  THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.commission_rate IS DISTINCT FROM OLD.commission_rate
     OR NEW.commission_rate_bonus IS DISTINCT FROM OLD.commission_rate_bonus
     OR NEW.commission_rate_bonus_until IS DISTINCT FROM OLD.commission_rate_bonus_until
     OR NEW.admin_paused IS DISTINCT FROM OLD.admin_paused
     -- El rating lo escribe create_rating (SECURITY DEFINER), nunca el dueño.
     OR NEW.rating_avg IS DISTINCT FROM OLD.rating_avg
     OR NEW.rating_count IS DISTINCT FROM OLD.rating_count
     -- El orden en el home lo decide Piki.
     OR NEW.sort_order IS DISTINCT FROM OLD.sort_order
     OR NEW.settles_via_platform IS DISTINCT FROM OLD.settles_via_platform
     OR NEW.city_id IS DISTINCT FROM OLD.city_id
  THEN
    RAISE EXCEPTION 'No autorizado a modificar la configuración administrativa del comercio.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
