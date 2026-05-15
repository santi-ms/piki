-- Sprint 1: confianza y onboarding
-- T1.1 — Businesses ahora exigen CUIT + foto del DNI del responsable
-- T1.2 — Riders ahora suben frente/dorso de DNI y opcional licencia + foto
-- T1.4 — Admin necesita leer el email del usuario para mandar el email de
--        aprobación/rechazo

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS cuit text,
  ADD COLUMN IF NOT EXISTS dni_responsable_url text;

-- Storage bucket dedicado a documentos (DNI, licencia). Público (los nombres
-- son UUID, no son enumerables), tope 10MB, image/* + pdf.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents', 'documents', true, 10485760,
  ARRAY['image/jpeg','image/png','image/webp','application/pdf']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "documents owner write" ON storage.objects;
DROP POLICY IF EXISTS "documents owner read" ON storage.objects;
DROP POLICY IF EXISTS "documents admin read" ON storage.objects;

CREATE POLICY "documents owner write" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "documents owner read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "documents admin read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'documents' AND public.is_admin()
  );

-- Update register_as_business: nueva firma con CUIT + dni_responsable_url
CREATE OR REPLACE FUNCTION public.register_as_business(
  p_name text,
  p_phone text,
  p_category_slug text,
  p_street text,
  p_number text DEFAULT NULL,
  p_neighborhood text DEFAULT NULL,
  p_description text DEFAULT NULL,
  p_lat double precision DEFAULT -27.4878,
  p_lng double precision DEFAULT -55.1199,
  p_cuit text DEFAULT NULL,
  p_dni_responsable_url text DEFAULT NULL
)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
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
  IF p_cuit IS NULL OR length(regexp_replace(p_cuit,'\D','','g')) NOT IN (10, 11) THEN
    RAISE EXCEPTION 'CUIT/CUIL inválido (deben ser 10 u 11 dígitos).';
  END IF;
  IF p_dni_responsable_url IS NULL OR length(trim(p_dni_responsable_url)) < 5 THEN
    RAISE EXCEPTION 'Subí una foto del DNI del responsable.';
  END IF;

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
    description, location, status, cuit, dni_responsable_url
  )
  VALUES (
    v_user, v_cat_id, trim(p_name), v_slug, trim(p_phone), trim(p_street),
    NULLIF(trim(p_number),''), NULLIF(trim(p_neighborhood),''),
    NULLIF(trim(p_description),''),
    ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
    'pending_approval',
    regexp_replace(p_cuit,'\D','','g'),
    p_dni_responsable_url
  )
  RETURNING * INTO v_row;

  UPDATE profiles SET role='business' WHERE id = v_user AND role NOT IN ('admin','business');
  RETURN v_row;
END $function$;

-- Update register_as_rider: ahora exige fotos del DNI; licencia si moto/auto
CREATE OR REPLACE FUNCTION public.register_as_rider(
  p_dni text,
  p_vehicle_type vehicle_type,
  p_vehicle_plate text DEFAULT NULL,
  p_dni_front_url text DEFAULT NULL,
  p_dni_back_url text DEFAULT NULL,
  p_license_url text DEFAULT NULL,
  p_vehicle_photo_url text DEFAULT NULL
)
RETURNS riders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_row riders;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Iniciá sesión.' USING ERRCODE='28000'; END IF;
  IF p_dni IS NULL OR length(trim(p_dni)) < 6 THEN
    RAISE EXCEPTION 'DNI inválido.';
  END IF;
  IF p_dni_front_url IS NULL OR p_dni_back_url IS NULL THEN
    RAISE EXCEPTION 'Subí frente y dorso del DNI.';
  END IF;
  IF p_vehicle_type IN ('moto','auto') AND p_license_url IS NULL THEN
    RAISE EXCEPTION 'Para moto/auto necesitamos foto de la licencia de conducir.';
  END IF;

  INSERT INTO riders (
    user_id, dni, vehicle_type, vehicle_plate, status, availability,
    dni_front_url, dni_back_url, license_url, vehicle_photo_url
  )
  VALUES (
    v_user,
    trim(p_dni),
    p_vehicle_type,
    NULLIF(trim(p_vehicle_plate),''),
    'pending_approval',
    'offline',
    p_dni_front_url,
    p_dni_back_url,
    p_license_url,
    p_vehicle_photo_url
  )
  ON CONFLICT (user_id) DO UPDATE
    SET dni = EXCLUDED.dni,
        vehicle_type = EXCLUDED.vehicle_type,
        vehicle_plate = EXCLUDED.vehicle_plate,
        dni_front_url = EXCLUDED.dni_front_url,
        dni_back_url = EXCLUDED.dni_back_url,
        license_url = EXCLUDED.license_url,
        vehicle_photo_url = EXCLUDED.vehicle_photo_url,
        updated_at = now()
  RETURNING * INTO v_row;

  UPDATE profiles SET role='rider' WHERE id = v_user AND role NOT IN ('admin','rider');
  RETURN v_row;
END $function$;

-- T1.4 helper — solo admin puede leer auth.users.email
CREATE OR REPLACE FUNCTION public.admin_get_user_email(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_email text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;
  SELECT email INTO v_email FROM auth.users WHERE id = p_user_id;
  RETURN v_email;
END
$$;

GRANT EXECUTE ON FUNCTION public.admin_get_user_email(uuid) TO authenticated;
