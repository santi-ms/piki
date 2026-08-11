-- El envío gratis también corre solo donde Piki cobra comisión.
--
-- Misma razón que la ruleta (migración 120): el envío gratis lo paga la
-- comisión. Con la comisión en 0 —como abre Goya— un pedido deja $350 y
-- regalarle el envío cuesta $2.243, así que cada pedido con envío gratis
-- terminaba $1.893 en rojo.
--
-- Se apagan las dos promos: la del jueves y la de fecha que se prende a mano
-- desde platform_settings. La segunda también, porque si no, prenderla en
-- Oberá se la regalaba de arrastre a todas las ciudades.

ALTER TABLE public.cities
  ADD COLUMN IF NOT EXISTS free_delivery_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.cities.free_delivery_enabled IS
  'Si las promos de envío gratis corren en esta ciudad. Se apaga donde la comisión esté bonificada: sin comisión no hay con qué pagar el envío.';

UPDATE public.cities SET free_delivery_enabled = true WHERE slug = 'obera';

-- La ciudad sale del comercio del pedido, no de lo que el cliente tenga
-- elegido: acá hay un comercio concreto y es el único dato que no se puede
-- falsear desde el navegador.
--
-- El comercio va primero para que la firma no choque con la vieja de un solo
-- argumento numérico: si las dos convivieran, llamarla con un solo parámetro
-- quedaría ambigua y Postgres cortaría con "function is not unique".
CREATE OR REPLACE FUNCTION public.is_free_delivery_now(
  p_business_id uuid,
  p_subtotal numeric DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM businesses b
    JOIN cities c ON c.id = b.city_id
    WHERE b.id = p_business_id AND c.free_delivery_enabled
  )
  AND (
    public.is_free_delivery_promo_active()
    OR (
      EXTRACT(ISODOW FROM (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')) = 4
      AND COALESCE(p_subtotal, 0) >= 10000
    )
  );
$fn$;

GRANT EXECUTE ON FUNCTION public.is_free_delivery_now(uuid, numeric)
  TO anon, authenticated, service_role;

-- Se reescriben create_order y quote_delivery cambiando sólo la llamada. Se
-- parte del texto que la base tiene AHORA en vez de pegar las funciones
-- enteras: son largas, cambian seguido, y transcribirlas es la forma más
-- fácil de perder por el camino algo que se arregló en otra migración.
DO $mig$
DECLARE
  v_src text;
  v_viejo text;
  v_nuevo text;
BEGIN
  -- create_order
  SELECT pg_get_functiondef(p.oid) INTO v_src
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.prokind = 'f' AND p.proname = 'create_order';

  v_viejo := 'public.is_free_delivery_now(v_subtotal)';
  v_nuevo := 'public.is_free_delivery_now(p_business_id, v_subtotal)';
  IF position(v_viejo in v_src) = 0 THEN
    RAISE EXCEPTION 'create_order no llama a is_free_delivery_now como se esperaba; revisar a mano antes de seguir.';
  END IF;
  EXECUTE replace(v_src, v_viejo, v_nuevo);

  -- quote_delivery
  SELECT pg_get_functiondef(p.oid) INTO v_src
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.prokind = 'f' AND p.proname = 'quote_delivery';

  v_viejo := 'public.is_free_delivery_now(p_subtotal)';
  v_nuevo := 'public.is_free_delivery_now(p_business_id, p_subtotal)';
  IF position(v_viejo in v_src) = 0 THEN
    RAISE EXCEPTION 'quote_delivery no llama a is_free_delivery_now como se esperaba; revisar a mano antes de seguir.';
  END IF;
  EXECUTE replace(v_src, v_viejo, v_nuevo);
END $mig$;

-- Recién ahora, con los dos llamadores apuntando a la nueva.
DROP FUNCTION IF EXISTS public.is_free_delivery_now(numeric);
