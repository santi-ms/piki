-- Devuelve las coordenadas de un comercio como JSON {lat, lng}.
-- Necesario porque PostGIS geography no se puede leer via JS client directamente.
CREATE OR REPLACE FUNCTION public.get_business_location(p_business_id uuid)
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
  SELECT json_build_object(
    'lat', ST_Y(location::geometry),
    'lng', ST_X(location::geometry)
  )
  FROM businesses
  WHERE id = p_business_id;
$$;

GRANT EXECUTE ON FUNCTION public.get_business_location(uuid) TO authenticated;
