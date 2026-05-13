-- Lets a business owner (or admin) move their comercio's pin without
-- exposing the raw PostGIS column over the JS client, which can't
-- serialize geography values.
CREATE OR REPLACE FUNCTION public.update_business_location(
  p_business_id uuid,
  p_lat double precision,
  p_lng double precision
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_owner uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE = '28000';
  END IF;
  IF p_lat IS NULL OR p_lng IS NULL THEN
    RAISE EXCEPTION 'Faltan coordenadas.';
  END IF;
  IF p_lat < -28.0 OR p_lat > -26.5 OR p_lng < -56.5 OR p_lng > -54.0 THEN
    RAISE EXCEPTION 'Ubicación fuera de Misiones.';
  END IF;

  SELECT owner_id INTO v_owner FROM businesses WHERE id = p_business_id;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'Comercio inexistente.';
  END IF;
  IF v_owner <> v_user AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.';
  END IF;

  UPDATE businesses
  SET location = ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
      updated_at = now()
  WHERE id = p_business_id;
END
$$;

GRANT EXECUTE ON FUNCTION public.update_business_location(uuid, double precision, double precision)
  TO authenticated;
