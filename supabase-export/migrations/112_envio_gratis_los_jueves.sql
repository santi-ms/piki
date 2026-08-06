-- Envío gratis todos los jueves, desde $10.000 de subtotal.
--
-- El jueves es el día más flojo: 6 pedidos históricos contra 23 del sábado. La
-- promo va ahí y no en el fin de semana justamente por eso — en el sábado le
-- regalaría el envío a gente que ya pedía igual.
--
-- EL MÍNIMO NO ES UN CAPRICHO. Sin él, un pedido de $4.000 deja comisión +
-- cargo de unos $700 y el rider cobra $2.800: se pierde plata de verdad. Desde
-- $10.000 las comisiones ya cubren al repartidor.
--
-- POR QUÉ SE PARCHEA Y NO SE REESCRIBE. create_order son 10.000 caracteres y
-- quote_delivery otros tantos; transcribirlos para cambiar una línea es pedir
-- un error de una letra. Se reemplaza sobre la propia definición que devuelve
-- pg_get_functiondef, con un chequeo previo que aborta si el texto esperado no
-- está — así la migración falla ruidosa en vez de aplicar a medias.

-- Reemplaza a is_free_delivery_promo_active(), que no recibía el subtotal y por
-- eso no podía evaluar un mínimo. La vieja queda: la usa el banner del home,
-- que sólo pregunta "¿hay promo?" sin un pedido en la mano.
CREATE OR REPLACE FUNCTION public.is_free_delivery_now(p_subtotal numeric DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $function$
  SELECT
    -- Promo por fecha (la de siempre): no mira monto.
    public.is_free_delivery_promo_active()
    OR (
      EXTRACT(ISODOW FROM (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')) = 4
      AND COALESCE(p_subtotal, 0) >= 10000
    );
$function$;

GRANT EXECUTE ON FUNCTION public.is_free_delivery_now(numeric) TO anon, authenticated;


DO $mig$
DECLARE v_src text;
BEGIN
  -- ── create_order: es quien manda sobre el precio final ──
  SELECT pg_get_functiondef(p.oid) INTO v_src
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'create_order' AND p.prokind = 'f';

  IF v_src IS NULL OR position('public.is_free_delivery_promo_active()' IN v_src) = 0 THEN
    RAISE EXCEPTION 'create_order: no se encontró la llamada a is_free_delivery_promo_active()';
  END IF;

  -- v_subtotal ya está calculado en ese punto (el bucle de items va antes).
  v_src := replace(v_src,
    'public.is_free_delivery_promo_active()',
    'public.is_free_delivery_now(v_subtotal)');
  EXECUTE v_src;

  -- ── quote_delivery: el preview del checkout ──
  -- Necesita el subtotal para poder evaluar el mínimo, así que se le agrega un
  -- parámetro al final con DEFAULT NULL. Al tener default, las llamadas viejas
  -- de 4 argumentos siguen resolviendo contra esta misma función.
  SELECT pg_get_functiondef(p.oid) INTO v_src
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'quote_delivery' AND p.prokind = 'f'
    AND pg_get_function_arguments(p.oid) NOT LIKE '%p_subtotal%';

  IF v_src IS NULL OR position('p_lng double precision DEFAULT NULL::double precision)' IN v_src) = 0 THEN
    RAISE EXCEPTION 'quote_delivery: no se encontró la firma esperada';
  END IF;

  v_src := replace(v_src,
    'p_lng double precision DEFAULT NULL::double precision)',
    'p_lng double precision DEFAULT NULL::double precision, p_subtotal numeric DEFAULT NULL)');
  v_src := replace(v_src,
    'public.is_free_delivery_promo_active()',
    'public.is_free_delivery_now(p_subtotal)');
  EXECUTE v_src;
END
$mig$;

-- La versión de 4 argumentos queda huérfana y ambigua para PostgREST: se borra
-- después de crear la nueva, que la cubre por el DEFAULT.
DROP FUNCTION IF EXISTS public.quote_delivery(uuid, uuid, double precision, double precision);

GRANT EXECUTE ON FUNCTION public.quote_delivery(uuid, uuid, double precision, double precision, numeric) TO anon, authenticated;
