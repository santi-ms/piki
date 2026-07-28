-- La ubicación de un comercio nuevo se fijaba en el centro de Oberá.
--
-- admin_create_business_for_user no recibía ciudad y hardcodeaba
-- ST_MakePoint(-55.1199, -27.4878). El panel le asignaba city_id DESPUÉS y lo
-- activaba enseguida, así que un comercio de Paso de los Libres quedaba
-- público con el pin a 350 km: la distancia y la tarifa se calculaban desde
-- Oberá, el checkout rebotaba por cobertura y el rider recibía un mapa a otra
-- provincia. Ahora nace en el centro de su propia ciudad.

CREATE OR REPLACE FUNCTION public.admin_create_business_for_user(
  p_owner_id uuid,
  p_full_name text,
  p_name text,
  p_phone text,
  p_category_slug text,
  p_street text,
  p_number text DEFAULT NULL::text,
  p_neighborhood text DEFAULT NULL::text,
  p_description text DEFAULT NULL::text,
  p_city_slug text DEFAULT NULL::text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_cat_id uuid; v_slug text; v_base_slug text; v_n int := 0; v_biz_id uuid;
  v_city cities;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_cat_id FROM categories WHERE slug = p_category_slug;
  IF v_cat_id IS NULL THEN RAISE EXCEPTION 'Categoría inválida.'; END IF;

  IF p_city_slug IS NOT NULL THEN
    SELECT * INTO v_city FROM cities WHERE slug = p_city_slug;
    IF v_city.id IS NULL THEN
      RAISE EXCEPTION 'Ciudad inválida: %', p_city_slug;
    END IF;
  END IF;

  UPDATE profiles SET full_name = trim(p_full_name), role = 'business' WHERE id = p_owner_id;

  v_base_slug := regexp_replace(lower(extensions.unaccent(trim(p_name))), '[^a-z0-9]+', '-', 'g');
  v_base_slug := regexp_replace(v_base_slug, '(^-+|-+$)', '', 'g');
  IF v_base_slug = '' THEN v_base_slug := 'comercio'; END IF;
  v_slug := v_base_slug;
  WHILE EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) LOOP
    v_n := v_n + 1; v_slug := v_base_slug || '-' || v_n;
  END LOOP;

  INSERT INTO businesses (owner_id, category_id, name, slug, phone, street, number,
                          neighborhood, description, location, status, city_id)
  VALUES (p_owner_id, v_cat_id, trim(p_name), v_slug, trim(p_phone), trim(p_street),
    NULLIF(trim(COALESCE(p_number,'')), ''), NULLIF(trim(COALESCE(p_neighborhood,'')), ''),
    NULLIF(trim(COALESCE(p_description,'')), ''),
    -- Centro de su ciudad. Es aproximado —el pin exacto se ajusta después
    -- desde Configuración— pero al menos cae en la ciudad correcta.
    ST_SetSRID(ST_MakePoint(
      COALESCE(v_city.center_lng, -55.1199),
      COALESCE(v_city.center_lat, -27.4878)
    ), 4326)::geography,
    'pending_approval', v_city.id)
  RETURNING id INTO v_biz_id;

  RETURN v_biz_id;
END $function$;


-- El control anti-dedazo del pin era un rectángulo fijo de Misiones
-- (lat -28.0..-26.5, lng -56.5..-54.0). Paso de los Libres está en Corrientes,
-- en -29.71/-57.09: queda FUERA de esos límites, así que ese comercio no podría
-- guardar su propia ubicación. Se cambia el rectángulo por una distancia
-- máxima al centro de la ciudad del comercio, que además escala solo cuando se
-- suma una ciudad nueva.
CREATE OR REPLACE FUNCTION public.update_business_location(
  p_business_id uuid,
  p_lat double precision,
  p_lng double precision
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_owner uuid;
  v_city_id uuid;
  v_km double precision;
BEGIN
  IF v_user IS NULL AND auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE = '28000';
  END IF;
  IF p_lat IS NULL OR p_lng IS NULL THEN
    RAISE EXCEPTION 'Faltan coordenadas.';
  END IF;

  SELECT owner_id, city_id INTO v_owner, v_city_id
    FROM businesses WHERE id = p_business_id;
  IF v_owner IS NULL THEN
    RAISE EXCEPTION 'Comercio inexistente.';
  END IF;
  IF auth.role() <> 'service_role' AND v_owner <> v_user AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  IF v_city_id IS NOT NULL THEN
    SELECT ST_Distance(
             ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
             ST_SetSRID(ST_MakePoint(c.center_lng, c.center_lat), 4326)::geography
           ) / 1000
      INTO v_km
      FROM cities c WHERE c.id = v_city_id;

    -- 60 km cubre con holgura cualquier ciudad y su periferia, y sigue
    -- atajando el dedazo que manda el pin a otra provincia.
    IF v_km > 60 THEN
      RAISE EXCEPTION 'Esa ubicación está a % km del centro de tu ciudad. Revisá el punto en el mapa.', round(v_km::numeric, 1);
    END IF;
  END IF;

  UPDATE businesses
     SET location = ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
   WHERE id = p_business_id;
END $function$;
