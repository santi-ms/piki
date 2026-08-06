-- Lista de espera por ciudad: quién quiere Piki donde todavía no llegamos.
--
-- Hasta ahora, el que elegía una ciudad en pre-lanzamiento entraba a una app
-- vacía y se iba sin dejar rastro. Ese es el momento de más intención que va a
-- tener esa persona —abrió la app, buscó su ciudad— y se estaba tirando.
--
-- Sirve para dos cosas concretas:
--   · decidir dónde abrir con demanda medida y no a ojo
--   · tener a quién avisarle el día del lanzamiento
--
-- Y de paso convierte el "más de 200 usuarios en Eldorado" que hoy se estima
-- en un número que se puede contar.

CREATE TABLE IF NOT EXISTS public.city_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES public.cities(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text NOT NULL,
  email text,
  notified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Un teléfono por ciudad. Si la misma persona se anota de nuevo se le actualiza
-- el nombre en vez de duplicar la fila, así el conteo no miente.
CREATE UNIQUE INDEX IF NOT EXISTS city_waitlist_ciudad_telefono
  ON public.city_waitlist (city_id, phone);

CREATE INDEX IF NOT EXISTS city_waitlist_ciudad_fecha
  ON public.city_waitlist (city_id, created_at DESC);

ALTER TABLE public.city_waitlist ENABLE ROW LEVEL SECURITY;

-- Sin política de INSERT a propósito: se entra sólo por city_waitlist_signup(),
-- que es SECURITY DEFINER y valida los datos. Así el formulario público no
-- necesita permiso de escritura sobre la tabla.
--
-- Y sin SELECT para anon: son datos de contacto de gente real. Los lee el admin
-- y nadie más.
DROP POLICY IF EXISTS city_waitlist_select_admin ON public.city_waitlist;
CREATE POLICY city_waitlist_select_admin ON public.city_waitlist
  FOR SELECT USING (public.is_admin());

-- Alta desde el formulario público. La persona no está logueada, así que no hay
-- auth.uid() del que agarrarse: la validación va toda acá adentro.
CREATE OR REPLACE FUNCTION public.city_waitlist_signup(
  p_city_slug text,
  p_full_name text,
  p_phone     text,
  p_email     text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_city uuid;
  v_tel  text := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
BEGIN
  SELECT id INTO v_city FROM cities WHERE slug = p_city_slug AND active;
  IF v_city IS NULL THEN
    RAISE EXCEPTION 'No encontramos esa ciudad.';
  END IF;

  IF length(trim(COALESCE(p_full_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Escribí tu nombre.';
  END IF;

  -- 8 dígitos es el mínimo de un número argentino sin característica. No se
  -- valida más fino a propósito: preferimos un número dudoso a perder el lead.
  IF length(v_tel) < 8 THEN
    RAISE EXCEPTION 'Revisá el número de WhatsApp.';
  END IF;

  INSERT INTO city_waitlist (city_id, full_name, phone, email)
  VALUES (
    v_city,
    trim(p_full_name),
    v_tel,
    NULLIF(trim(COALESCE(p_email, '')), '')
  )
  ON CONFLICT (city_id, phone) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email     = COALESCE(EXCLUDED.email, city_waitlist.email);
END
$function$;

REVOKE ALL ON FUNCTION public.city_waitlist_signup(text, text, text, text) FROM public;
GRANT EXECUTE ON FUNCTION public.city_waitlist_signup(text, text, text, text) TO anon, authenticated;

-- Goya (Corrientes), que todavía no estaba cargada.
INSERT INTO public.cities (name, slug, center_lat, center_lng, is_pre_launch, active)
VALUES ('Goya', 'goya', -29.1394, -59.2646, true, true)
ON CONFLICT (slug) DO NOTHING;
