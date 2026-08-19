-- Flotas de reparto: empresas de mandados cuyos cadetes trabajan en Piki.
--
-- La primera es DKD Mandados (maneja ~80% de los envíos de comercios de
-- Oberá). El acuerdo: sus cadetes reparten pedidos de Piki, y su dueño ve
-- desde una cuenta propia todo lo que hicieron sus cadetes — sin pedirle
-- reportes a nadie.
--
-- Cada cadete se registra individualmente igual que cualquier rider (DNI,
-- vehículo, aprobación de Piki): la flota es una marca sobre el rider, no un
-- atajo de verificación. En el alta eligen su empresa de una lista.

CREATE TABLE public.fleets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  -- La cuenta del dueño. Se enlaza a mano cuando el dueño crea su usuario;
  -- NULL mientras tanto (la flota ya puede recibir cadetes igual).
  owner_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  city_id uuid REFERENCES public.cities(id),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.fleets ENABLE ROW LEVEL SECURITY;

-- Nombre y slug son públicos: el formulario de alta de rider los lista.
CREATE POLICY fleets_public_read ON public.fleets
  FOR SELECT USING (active OR owner_user_id = (SELECT auth.uid()) OR is_admin());

CREATE POLICY fleets_admin_write ON public.fleets
  FOR ALL USING (is_admin()) WITH CHECK (is_admin());

ALTER TABLE public.riders
  ADD COLUMN fleet_id uuid REFERENCES public.fleets(id) ON DELETE SET NULL;

INSERT INTO public.fleets (slug, name, city_id)
SELECT 'dkd', 'DKD Mandados', id FROM public.cities WHERE slug = 'obera';

-- ── register_as_rider aprende la flota ─────────────────────────────────────
--
-- Se eliminan las DOS firmas anteriores (quedaba una legacy de 3 parámetros
-- además de la vigente de 7): con la nueva de 8 conviviendo con ellas,
-- PostgREST no sabría cuál resolver cuando el cliente manda un subconjunto
-- de parámetros nombrados. El cliente viejo que llama con 7 cae en la nueva
-- por el DEFAULT del octavo.

DROP FUNCTION IF EXISTS public.register_as_rider(text, vehicle_type, text);
DROP FUNCTION IF EXISTS public.register_as_rider(text, vehicle_type, text, text, text, text, text);

CREATE FUNCTION public.register_as_rider(
  p_dni text,
  p_vehicle_type vehicle_type,
  p_vehicle_plate text DEFAULT NULL,
  p_dni_front_url text DEFAULT NULL,
  p_dni_back_url text DEFAULT NULL,
  p_license_url text DEFAULT NULL,
  p_vehicle_photo_url text DEFAULT NULL,
  p_fleet_slug text DEFAULT NULL
)
RETURNS riders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_fleet uuid := NULL;
  v_row riders;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE='28000'; END IF;
  IF p_dni IS NULL OR length(trim(p_dni)) < 6 THEN
    RAISE EXCEPTION 'DNI inválido.';
  END IF;
  IF p_dni_front_url IS NULL OR p_dni_back_url IS NULL THEN
    RAISE EXCEPTION 'Subí frente y dorso del DNI.';
  END IF;
  -- Para moto/auto exigimos también licencia. A pie / bici no la necesitan.
  IF p_vehicle_type IN ('moto','auto') AND p_license_url IS NULL THEN
    RAISE EXCEPTION 'Para moto/auto necesitamos foto de la licencia de conducir.';
  END IF;

  -- La flota viene del select del formulario, que sale de esta misma tabla:
  -- si el slug no existe algo está desincronizado y conviene el error claro
  -- antes que registrar al cadete como independiente en silencio.
  IF p_fleet_slug IS NOT NULL AND trim(p_fleet_slug) <> '' THEN
    SELECT id INTO v_fleet FROM fleets WHERE slug = trim(p_fleet_slug) AND active;
    IF v_fleet IS NULL THEN
      RAISE EXCEPTION 'La empresa de mandados elegida no existe.';
    END IF;
  END IF;

  INSERT INTO riders (
    user_id, dni, vehicle_type, vehicle_plate, status, availability,
    dni_front_url, dni_back_url, license_url, vehicle_photo_url, fleet_id
  )
  VALUES (
    v_user,
    trim(p_dni),
    p_vehicle_type,
    NULLIF(trim(p_vehicle_plate),''),
    'pending_approval',
    'offline',
    p_dni_front_url,
    p_dni_back_url,
    p_license_url,
    p_vehicle_photo_url,
    v_fleet
  )
  ON CONFLICT (user_id) DO UPDATE
    SET dni = EXCLUDED.dni,
        vehicle_type = EXCLUDED.vehicle_type,
        vehicle_plate = EXCLUDED.vehicle_plate,
        dni_front_url = EXCLUDED.dni_front_url,
        dni_back_url = EXCLUDED.dni_back_url,
        license_url = EXCLUDED.license_url,
        vehicle_photo_url = EXCLUDED.vehicle_photo_url,
        fleet_id = EXCLUDED.fleet_id,
        updated_at = now()
  RETURNING * INTO v_row;

  UPDATE profiles SET role='rider' WHERE id = v_user AND role NOT IN ('admin','rider');
  RETURN v_row;
END $function$;

REVOKE ALL ON FUNCTION public.register_as_rider(text, vehicle_type, text, text, text, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_as_rider(text, vehicle_type, text, text, text, text, text, text) TO authenticated, service_role;

-- ── Lo que ve el dueño de la flota ─────────────────────────────────────────
--
-- SECURITY DEFINER porque los pedidos tienen RLS de "cada uno ve lo suyo" y
-- el dueño no es parte de ningún pedido. Las dos funciones validan adentro
-- que la flota sea del auth.uid() que llama, y devuelven SOLO lo operativo:
-- ni dirección, ni teléfono, ni nombre del cliente. El cadete ya conoce esos
-- datos en la calle; el dueño no los necesita para controlar su flota.

CREATE FUNCTION public.fleet_riders(p_fleet_id uuid)
RETURNS TABLE (
  rider_id uuid,
  nombre text,
  vehicle_type vehicle_type,
  status rider_status,
  availability rider_availability,
  total_deliveries integer,
  rating_avg numeric,
  last_seen_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT r.id, pr.full_name, r.vehicle_type, r.status, r.availability,
         r.total_deliveries, r.rating_avg, r.last_seen_at
  FROM riders r
  JOIN profiles pr ON pr.id = r.user_id
  WHERE r.fleet_id = p_fleet_id
    AND EXISTS (
      SELECT 1 FROM fleets f
      WHERE f.id = p_fleet_id AND f.owner_user_id = auth.uid()
    )
  ORDER BY r.total_deliveries DESC, pr.full_name;
$$;

CREATE FUNCTION public.fleet_deliveries(p_fleet_id uuid, p_limit int DEFAULT 200)
RETURNS TABLE (
  order_number integer,
  created_at timestamptz,
  delivered_at timestamptz,
  status order_status,
  business_name text,
  rider_name text,
  delivery_fee numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT o.order_number, o.created_at, o.delivered_at, o.status,
         b.name, pr.full_name,
         COALESCE(o.rider_payout_delivery_fee, o.delivery_fee)
  FROM orders o
  JOIN riders r ON r.id = o.rider_id
  JOIN profiles pr ON pr.id = r.user_id
  JOIN businesses b ON b.id = o.business_id
  WHERE r.fleet_id = p_fleet_id
    AND EXISTS (
      SELECT 1 FROM fleets f
      WHERE f.id = p_fleet_id AND f.owner_user_id = auth.uid()
    )
  ORDER BY o.created_at DESC
  LIMIT LEAST(GREATEST(p_limit, 1), 500);
$$;

-- anon no tiene nada que hacer acá; sin sesión no hay flota propia.
REVOKE ALL ON FUNCTION public.fleet_riders(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fleet_riders(uuid) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.fleet_deliveries(uuid, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fleet_deliveries(uuid, int) TO authenticated, service_role;
