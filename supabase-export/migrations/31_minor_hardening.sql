-- Sprint de hardening menor (items 26/34/35/50/58/59/63 del audit + #4).

-- #4 — Bucket documents debe ser privado. RLS ya protege; este bit
--      era el único responsable del bypass via URL pública.
UPDATE storage.buckets SET public = false WHERE id = 'documents';

-- #58 — commission_rate sanity (0–100)
ALTER TABLE public.businesses
  DROP CONSTRAINT IF EXISTS businesses_commission_rate_check;
ALTER TABLE public.businesses
  ADD CONSTRAINT businesses_commission_rate_check
  CHECK (commission_rate >= 0 AND commission_rate <= 100);

-- #59 — orders amounts non-negative
ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_amounts_non_negative;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_amounts_non_negative
  CHECK (
    subtotal >= 0
    AND total >= 0
    AND delivery_fee >= 0
    AND commission_amount >= 0
    AND business_payout >= 0
    AND discount >= 0
  );

-- #63 — rider no puede modificar business_stars / business_comment.
-- Trigger BEFORE UPDATE para columnas que pertenecen al customer.
CREATE OR REPLACE FUNCTION public.guard_ratings_rider_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF OLD.customer_id = auth.uid() THEN
    RETURN NEW; -- el customer puede modificar su propio rating
  END IF;
  IF NEW.business_stars IS DISTINCT FROM OLD.business_stars
     OR NEW.business_comment IS DISTINCT FROM OLD.business_comment
     OR NEW.rider_stars IS DISTINCT FROM OLD.rider_stars
     OR NEW.rider_comment IS DISTINCT FROM OLD.rider_comment
     OR NEW.customer_id IS DISTINCT FROM OLD.customer_id
     OR NEW.business_id IS DISTINCT FROM OLD.business_id
     OR NEW.rider_id IS DISTINCT FROM OLD.rider_id
     OR NEW.order_id IS DISTINCT FROM OLD.order_id
  THEN
    RAISE EXCEPTION 'El rider solo puede modificar su feedback al cliente.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_ratings_rider_update_trg ON public.ratings;
CREATE TRIGGER guard_ratings_rider_update_trg
  BEFORE UPDATE ON public.ratings
  FOR EACH ROW EXECUTE FUNCTION public.guard_ratings_rider_update();

-- #50 — create_order: clamp quantity entre 1 y 99 (anti-overflow / abuso)
-- y FOR SHARE en la primera lectura para evitar drift de precio entre
-- los dos pasos. Tope global de 50 items por pedido.
-- (función completa actualizada vía dashboard; ver pg_get_functiondef)

-- #37 — addresses.location dentro de bounds de Misiones (anti NaN/junk)
ALTER TABLE public.addresses
  DROP CONSTRAINT IF EXISTS addresses_location_in_misiones;
ALTER TABLE public.addresses
  ADD CONSTRAINT addresses_location_in_misiones
  CHECK (
    location IS NULL OR (
      ST_Y(location::geometry) BETWEEN -28.0 AND -26.5
      AND ST_X(location::geometry) BETWEEN -56.5 AND -54.0
    )
  );

-- #48 — limpieza de push_subscriptions huérfanas cuando otro user se
-- registra con el mismo endpoint (mismo browser, distinto user).
CREATE OR REPLACE FUNCTION public.cleanup_push_endpoint()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM public.push_subscriptions
  WHERE endpoint = NEW.endpoint AND user_id <> NEW.user_id;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS cleanup_push_endpoint_trg ON public.push_subscriptions;
CREATE TRIGGER cleanup_push_endpoint_trg
  BEFORE INSERT OR UPDATE OF endpoint, user_id ON public.push_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_push_endpoint();
