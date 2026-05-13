
-- 1. Lock down profiles.role self-update: only admins or SECURITY DEFINER funcs may change it
CREATE OR REPLACE FUNCTION public.prevent_role_self_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- allow if caller is an admin
    IF EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
      RETURN NEW;
    END IF;
    -- otherwise block
    RAISE EXCEPTION 'No podés cambiar tu rol.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS profiles_block_role_self_update ON public.profiles;
CREATE TRIGGER profiles_block_role_self_update
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.prevent_role_self_update();

-- 2. Update register_as_rider to create as pending_approval (was 'active')
CREATE OR REPLACE FUNCTION public.register_as_rider(
  p_dni text,
  p_vehicle_type vehicle_type,
  p_vehicle_plate text DEFAULT NULL
)
RETURNS riders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_row riders;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE='28000'; END IF;
  IF p_dni IS NULL OR length(trim(p_dni)) < 6 THEN
    RAISE EXCEPTION 'DNI inválido.';
  END IF;

  INSERT INTO riders (user_id, dni, vehicle_type, vehicle_plate, status, availability)
  VALUES (
    v_user,
    trim(p_dni),
    p_vehicle_type,
    NULLIF(trim(p_vehicle_plate),''),
    'pending_approval',
    'offline'
  )
  ON CONFLICT (user_id) DO UPDATE
    SET dni = EXCLUDED.dni,
        vehicle_type = EXCLUDED.vehicle_type,
        vehicle_plate = EXCLUDED.vehicle_plate,
        updated_at = now()
  RETURNING * INTO v_row;

  UPDATE profiles SET role='rider' WHERE id = v_user AND role NOT IN ('admin','rider');
  RETURN v_row;
END $$;

-- 3. New RPC: register_as_business — single-shot business creation with pending status
CREATE OR REPLACE FUNCTION public.register_as_business(
  p_name text,
  p_phone text,
  p_category_slug text,
  p_street text,
  p_number text DEFAULT NULL,
  p_neighborhood text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_lat double precision DEFAULT -27.4878,
  p_lng double precision DEFAULT -55.1199
)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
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

  -- generate unique slug from name
  v_base_slug := regexp_replace(lower(unaccent(trim(p_name))), '[^a-z0-9]+', '-', 'g');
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
END $$;

-- 4. Approval helpers (admin-only)
CREATE OR REPLACE FUNCTION public.admin_set_business_status(p_id uuid, p_status business_status)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_row businesses;
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Solo admins.' USING ERRCODE='42501'; END IF;
  UPDATE businesses SET status = p_status, updated_at = now() WHERE id = p_id RETURNING * INTO v_row;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_rider_status(p_id uuid, p_status rider_status)
RETURNS riders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_row riders;
BEGIN
  IF NOT is_admin() THEN RAISE EXCEPTION 'Solo admins.' USING ERRCODE='42501'; END IF;
  UPDATE riders SET status = p_status, updated_at = now() WHERE id = p_id RETURNING * INTO v_row;
  RETURN v_row;
END $$;

GRANT EXECUTE ON FUNCTION public.register_as_business(text,text,text,text,text,text,text,double precision,double precision) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_business_status(uuid, business_status) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_rider_status(uuid, rider_status) TO authenticated;
