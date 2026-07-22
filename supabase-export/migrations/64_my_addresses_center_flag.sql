-- RPC para listar las direcciones del usuario marcando cuáles quedaron con el
-- pin en el centro (sin ubicación real). Mismo criterio que el guard de
-- create_order (migración 63): centro histórico de Oberá o el centro de
-- cualquier ciudad, dentro de 30m. Lo usa "Mis direcciones" para pintar un
-- aviso y el checkout para frenar antes de intentar el pedido, en vez de que el
-- cliente se coma el rechazo recién al confirmar.
CREATE OR REPLACE FUNCTION public.my_addresses()
 RETURNS TABLE(
   id uuid,
   label text,
   number text,
   apartment text,
   neighborhood text,
   reference text,
   street text,
   is_default boolean,
   at_center boolean
 )
 LANGUAGE sql
 SECURITY DEFINER
 STABLE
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
    ) AS at_center
  FROM addresses a
  WHERE a.user_id = auth.uid()
  ORDER BY a.is_default DESC, a.created_at ASC;
$function$;

REVOKE ALL ON FUNCTION public.my_addresses() FROM anon;
GRANT EXECUTE ON FUNCTION public.my_addresses() TO authenticated;
