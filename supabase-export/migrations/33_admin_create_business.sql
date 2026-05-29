-- Permite al trigger que protege profiles.role ser bypasseado
-- cuando es invocado desde contexto postgres (SECURITY DEFINER / migración).
CREATE OR REPLACE FUNCTION public.prevent_role_self_update()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    -- Permitir si corre como postgres (SECURITY DEFINER functions, migraciones)
    IF current_user IN ('postgres', 'supabase_admin') THEN RETURN NEW; END IF;
    -- Permitir si el caller es admin autenticado
    IF auth.uid() IS NOT NULL AND EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    ) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'No podés cambiar tu rol.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

-- Función SECURITY DEFINER que crea un comercio para un usuario ya existente.
-- Solo invocable desde service_role (server actions del admin).
CREATE OR REPLACE FUNCTION public.admin_create_business_for_user(
  p_owner_id     uuid,
  p_full_name    text,
  p_name         text,
  p_phone        text,
  p_category_slug text,
  p_street       text,
  p_number       text DEFAULT NULL,
  p_neighborhood text DEFAULT NULL,
  p_description  text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  v_cat_id      uuid;
  v_slug        text;
  v_base_slug   text;
  v_n           int := 0;
  v_biz_id      uuid;
BEGIN
  -- Validaciones básicas
  IF p_name IS NULL OR length(trim(p_name)) < 2 THEN
    RAISE EXCEPTION 'Nombre inválido.';
  END IF;
  IF p_phone IS NULL OR length(trim(p_phone)) < 6 THEN
    RAISE EXCEPTION 'Teléfono inválido.';
  END IF;
  IF p_street IS NULL OR length(trim(p_street)) < 2 THEN
    RAISE EXCEPTION 'Dirección inválida.';
  END IF;

  SELECT id INTO v_cat_id FROM categories WHERE slug = p_category_slug;
  IF v_cat_id IS NULL THEN RAISE EXCEPTION 'Categoría inválida.'; END IF;

  -- Actualizar perfil (trigger permite cambio porque current_user = 'postgres')
  UPDATE profiles
  SET full_name = trim(p_full_name), role = 'business'
  WHERE id = p_owner_id;

  -- Generar slug único a partir del nombre
  v_base_slug := regexp_replace(
    lower(extensions.unaccent(trim(p_name))), '[^a-z0-9]+', '-', 'g'
  );
  v_base_slug := regexp_replace(v_base_slug, '(^-+|-+$)', '', 'g');
  IF v_base_slug = '' THEN v_base_slug := 'comercio'; END IF;
  v_slug := v_base_slug;
  WHILE EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) LOOP
    v_n := v_n + 1;
    v_slug := v_base_slug || '-' || v_n;
  END LOOP;

  -- Insertar negocio (ubicación por defecto = centro de Oberá)
  INSERT INTO businesses (
    owner_id, category_id, name, slug, phone,
    street, number, neighborhood, description,
    location, status
  ) VALUES (
    p_owner_id,
    v_cat_id,
    trim(p_name),
    v_slug,
    trim(p_phone),
    trim(p_street),
    NULLIF(trim(COALESCE(p_number, '')), ''),
    NULLIF(trim(COALESCE(p_neighborhood, '')), ''),
    NULLIF(trim(COALESCE(p_description, '')), ''),
    ST_SetSRID(ST_MakePoint(-55.1199, -27.4878), 4326)::geography,
    'pending_approval'
  )
  RETURNING id INTO v_biz_id;

  RETURN v_biz_id;
END $$;

-- Solo service_role puede invocar esta función
REVOKE ALL ON FUNCTION public.admin_create_business_for_user(
  uuid, text, text, text, text, text, text, text, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_create_business_for_user(
  uuid, text, text, text, text, text, text, text, text
) TO service_role;
