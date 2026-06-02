
-- Fix 1: CUIT es opcional en el formulario — el RPC no debe rechazar NULL.
-- Fix 2: Idempotencia ante doble-submit: si el mismo owner ya tiene un
--        comercio con el mismo nombre, devolvemos esa fila en lugar de
--        insertar un duplicado. Cubre el caso WiFi cortado / batería muerta
--        mientras el request estaba en vuelo.

CREATE OR REPLACE FUNCTION public.register_as_business(
  p_name                text,
  p_phone               text,
  p_category_slug       text,
  p_street              text,
  p_number              text             DEFAULT NULL,
  p_neighborhood        text             DEFAULT NULL,
  p_description         text             DEFAULT NULL,
  p_lat                 double precision DEFAULT -27.4878,
  p_lng                 double precision DEFAULT -55.1199,
  p_cuit                text             DEFAULT NULL,
  p_dni_responsable_url text             DEFAULT NULL
)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_user      uuid := auth.uid();
  v_cat_id    uuid;
  v_slug      text;
  v_base_slug text;
  v_n         int  := 0;
  v_row       businesses;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE = '28000';
  END IF;
  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'Nombre inválido.';
  END IF;
  IF p_phone IS NULL OR length(trim(p_phone)) < 6 THEN
    RAISE EXCEPTION 'Teléfono inválido.';
  END IF;
  IF p_street IS NULL OR length(trim(p_street)) < 2 THEN
    RAISE EXCEPTION 'Dirección inválida.';
  END IF;

  -- CUIT es opcional; solo validamos formato si se provee.
  IF p_cuit IS NOT NULL AND length(regexp_replace(p_cuit, '\D', '', 'g')) NOT IN (10, 11) THEN
    RAISE EXCEPTION 'CUIT/CUIL inválido (deben ser 10 u 11 dígitos).';
  END IF;

  IF p_dni_responsable_url IS NULL OR length(trim(p_dni_responsable_url)) < 5 THEN
    RAISE EXCEPTION 'Subí una foto del DNI del responsable.';
  END IF;

  -- Idempotencia: si este owner ya registró un comercio con el mismo nombre
  -- devolvemos la fila existente en lugar de crear un duplicado.
  SELECT * INTO v_row
  FROM businesses
  WHERE owner_id = v_user
    AND lower(trim(name)) = lower(trim(p_name))
  LIMIT 1;
  IF FOUND THEN
    RETURN v_row;
  END IF;

  SELECT id INTO v_cat_id FROM categories WHERE slug = p_category_slug;
  IF v_cat_id IS NULL THEN RAISE EXCEPTION 'Categoría inválida.'; END IF;

  -- Slug único a partir del nombre.
  v_base_slug := regexp_replace(
    lower(extensions.unaccent(trim(p_name))), '[^a-z0-9]+', '-', 'g'
  );
  v_base_slug := regexp_replace(v_base_slug, '(^-+|-+$)', '', 'g');
  IF v_base_slug = '' THEN v_base_slug := 'comercio'; END IF;
  v_slug := v_base_slug;
  WHILE EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) LOOP
    v_n    := v_n + 1;
    v_slug := v_base_slug || '-' || v_n;
  END LOOP;

  INSERT INTO businesses (
    owner_id, category_id, name, slug, phone,
    street, number, neighborhood, description,
    location, status, cuit, dni_responsable_url
  )
  VALUES (
    v_user,
    v_cat_id,
    trim(p_name),
    v_slug,
    trim(p_phone),
    trim(p_street),
    NULLIF(trim(p_number), ''),
    NULLIF(trim(p_neighborhood), ''),
    NULLIF(trim(p_description), ''),
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    'pending_approval',
    -- Guardamos solo dígitos; NULL si vacío u omitido.
    NULLIF(regexp_replace(COALESCE(p_cuit, ''), '\D', '', 'g'), ''),
    p_dni_responsable_url
  )
  RETURNING * INTO v_row;

  UPDATE profiles
  SET role = 'business'
  WHERE id = v_user
    AND role NOT IN ('admin', 'business');

  RETURN v_row;
END $function$;
