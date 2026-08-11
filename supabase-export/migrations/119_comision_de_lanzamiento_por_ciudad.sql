-- Comisión de lanzamiento por ciudad.
--
-- Para abrir una ciudad nueva conviene bonificar la comisión a todos sus
-- comercios por un tiempo. Hasta ahora la bonificación era por comercio y el
-- reloj arrancaba el día que se lo activaba (commission_rate_bonus_until =
-- alta + 3 meses). Para abrir una ciudad eso no sirve: los comercios se
-- registran de a poco durante las semanas PREVIAS al lanzamiento, así que a
-- cada uno se le vencía en una fecha distinta y los primeros se gastaban la
-- promo sin poder vender todavía.
--
-- Acá la promo vive en la ciudad y el reloj arranca EL DÍA DEL LANZAMIENTO
-- (cuando se le saca el pre-launch), no cuando cada comercio se da de alta.
-- Todos tienen la misma ventana y se les termina el mismo día.

ALTER TABLE public.cities
  ADD COLUMN IF NOT EXISTS launch_commission_rate numeric,
  ADD COLUMN IF NOT EXISTS launch_commission_days integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS launch_commission_until timestamptz;

COMMENT ON COLUMN public.cities.launch_commission_rate IS
  'Comisión bonificada durante el lanzamiento (0 = sin comisión). NULL = la ciudad no tiene promo.';
COMMENT ON COLUMN public.cities.launch_commission_days IS
  'Cuántos días dura la promo, contados desde el lanzamiento de la ciudad.';
COMMENT ON COLUMN public.cities.launch_commission_until IS
  'Fin de la promo. La estampa sola el trigger al lanzar la ciudad; NULL = todavía no se lanzó.';

DO $mig$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cities_launch_commission_rate_valida') THEN
    ALTER TABLE public.cities ADD CONSTRAINT cities_launch_commission_rate_valida
      CHECK (launch_commission_rate IS NULL
             OR (launch_commission_rate >= 0 AND launch_commission_rate <= 100));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'cities_launch_commission_days_valida') THEN
    ALTER TABLE public.cities ADD CONSTRAINT cities_launch_commission_days_valida
      CHECK (launch_commission_days > 0 AND launch_commission_days <= 365);
  END IF;
END $mig$;

-- El reloj arranca solo al lanzar la ciudad.
CREATE OR REPLACE FUNCTION public.stamp_launch_commission()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $fn$
BEGIN
  -- Sólo al pasar de "próximamente" a "lanzada", y sólo la primera vez: si la
  -- ciudad vuelve a pre-launch y se relanza, la ventana NO se reinicia. Para
  -- volver a correrla hay que limpiar launch_commission_until a mano — es una
  -- decisión comercial, no algo que deba pasar por tocar un botón dos veces.
  IF OLD.is_pre_launch AND NOT NEW.is_pre_launch
     AND NEW.launch_commission_rate IS NOT NULL
     AND NEW.launch_commission_until IS NULL THEN
    NEW.launch_commission_until := now() + make_interval(days => NEW.launch_commission_days);
  END IF;
  RETURN NEW;
END $fn$;

DROP TRIGGER IF EXISTS cities_stamp_launch_commission ON public.cities;
CREATE TRIGGER cities_stamp_launch_commission
  BEFORE UPDATE ON public.cities
  FOR EACH ROW
  EXECUTE FUNCTION public.stamp_launch_commission();

-- La tarifa efectiva ahora mira también la promo de la ciudad.
--
-- Se queda con la MENOR de las dos (promo de ciudad vs. tarifa del comercio) y
-- no con la de la ciudad a secas: si a un comercio se le negoció algo mejor que
-- la promo, la promo no se lo puede empeorar.
--
-- Las ciudades sin promo tienen launch_commission_rate NULL, el COALESCE
-- devuelve 9999 y LEAST se queda con la tarifa del comercio: para Oberá, El
-- Dorado y Paso de los Libres no cambia absolutamente nada.
CREATE OR REPLACE FUNCTION public.effective_commission_rate(p_business businesses)
RETURNS numeric
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $fn$
  SELECT LEAST(
    COALESCE(
      (SELECT c.launch_commission_rate
         FROM cities c
        WHERE c.id = p_business.city_id
          AND c.launch_commission_rate IS NOT NULL
          AND c.launch_commission_until IS NOT NULL
          AND c.launch_commission_until > now()),
      9999),
    CASE
      WHEN p_business.commission_rate_bonus_until IS NOT NULL
           AND p_business.commission_rate_bonus_until > now()
        THEN COALESCE(p_business.commission_rate_bonus, 10.00)
      ELSE p_business.commission_rate
    END
  );
$fn$;

-- Goya abre sin comisión por 30 días. La fecha de fin queda en NULL hasta que
-- se apriete "Lanzar ciudad" en /admin-piki/ciudades.
UPDATE public.cities
SET launch_commission_rate = 0,
    launch_commission_days = 30
WHERE slug = 'goya';
