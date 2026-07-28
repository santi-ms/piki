-- my_addresses no devolvía las coordenadas de la dirección, así que el
-- checkout no tenía con qué saber a qué ciudad pertenece cada una: las
-- listaba todas. Alguien que había pedido en Oberá y ahora tiene El Dorado
-- elegida podía elegir su dirección vieja; el pedido se cotizaba contra el
-- comercio equivocado y moría recién en el control de cobertura.
--
-- Se agregan lat/lng (mismo par de helpers que usa create_order para el
-- snapshot) y el checkout filtra por cercanía al centro de la ciudad activa.
-- Cambia el tipo de retorno, así que hay que dropear y recrear.

DROP FUNCTION IF EXISTS public.my_addresses();

CREATE FUNCTION public.my_addresses()
RETURNS TABLE(
  id uuid, label text, number text, apartment text, neighborhood text,
  reference text, street text, is_default boolean, at_center boolean,
  lat double precision, lng double precision
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT
    a.id, a.label, a.number, a.apartment, a.neighborhood,
    a.reference, a.street, a.is_default,
    (
      ST_DWithin(
        a.location,
        ST_SetSRID(ST_MakePoint(-55.1199, -27.4878), 4326)::geography, 30)
      OR EXISTS (
        SELECT 1 FROM cities c
        WHERE ST_DWithin(
          a.location,
          ST_SetSRID(ST_MakePoint(c.center_lng, c.center_lat), 4326)::geography, 30)
      )
    ) AS at_center,
    geog_lat(a.location) AS lat,
    geog_lng(a.location) AS lng
  FROM addresses a
  WHERE a.user_id = auth.uid()
  ORDER BY a.is_default DESC, a.created_at ASC;
$function$;

REVOKE ALL ON FUNCTION public.my_addresses() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_addresses() TO authenticated, service_role;
