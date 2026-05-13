
create or replace function public.register_as_business(
  p_name text,
  p_phone text,
  p_category_slug text,
  p_street text,
  p_number text default null,
  p_neighborhood text default null,
  p_description text default null,
  p_lat double precision default -27.4878,
  p_lng double precision default -55.1199
)
returns businesses
language plpgsql
security definer
set search_path to 'public', 'extensions'
as $function$
DECLARE
  v_user uuid := auth.uid();
  v_cat_id uuid;
  v_slug text;
  v_base_slug text;
  v_n int := 0;
  v_row businesses;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE='28000'; END IF;
  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN RAISE EXCEPTION 'Nombre inválido.'; END IF;
  IF p_phone IS NULL OR length(trim(p_phone)) < 6 THEN RAISE EXCEPTION 'Teléfono inválido.'; END IF;
  IF p_street IS NULL OR length(trim(p_street)) < 2 THEN RAISE EXCEPTION 'Dirección inválida.'; END IF;

  SELECT id INTO v_cat_id FROM categories WHERE slug = p_category_slug;
  IF v_cat_id IS NULL THEN RAISE EXCEPTION 'Categoría inválida.'; END IF;

  v_base_slug := regexp_replace(lower(extensions.unaccent(trim(p_name))), '[^a-z0-9]+', '-', 'g');
  v_base_slug := regexp_replace(v_base_slug, '(^-+|-+$)', '', 'g');
  IF v_base_slug = '' THEN v_base_slug := 'comercio'; END IF;
  v_slug := v_base_slug;
  WHILE EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) LOOP
    v_n := v_n + 1;
    v_slug := v_base_slug || '-' || v_n;
  END LOOP;

  INSERT INTO businesses (
    owner_id, category_id, name, slug, phone, street, number, neighborhood,
    description, location, status
  )
  VALUES (
    v_user, v_cat_id, trim(p_name), v_slug, trim(p_phone), trim(p_street),
    NULLIF(trim(p_number),''), NULLIF(trim(p_neighborhood),''),
    NULLIF(trim(p_description),''),
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    'pending_approval'
  )
  RETURNING * INTO v_row;

  UPDATE profiles SET role='business' WHERE id = v_user AND role NOT IN ('admin','business');
  RETURN v_row;
END $function$;
