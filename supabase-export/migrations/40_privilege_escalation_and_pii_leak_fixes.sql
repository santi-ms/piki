-- Auditoría de seguridad: funciones SECURITY DEFINER y RLS. Hallazgos
-- críticos/altos, todos confirmados contra la definición viva antes de
-- aplicar:
--
-- 1) riders_select_authenticated (RLS de `riders`) tenía qual=true para el
--    rol authenticated. Postgres OR-ea políticas permisivas múltiples, así
--    que esta política por sí sola dejaba que cualquier usuario logueado
--    hiciera `select * from riders` y viera el DNI, fotos de documentos,
--    licencia, foto del vehículo y ubicación GPS en vivo de TODOS los
--    riders — no solo el propio o el asignado a su pedido. Se elimina: la
--    política riders_own_select (user_id = auth.uid() OR is_admin()) ya
--    cubre todo el acceso legítimo (confirmado: ningún código de la app
--    depende de leer riders de otros usuarios via este camino).
--
-- 2) admin_set_business_status / admin_set_rider_status chequeaban
--    `auth.uid() IS NOT NULL AND NOT is_admin()` para exigir admin. La
--    intención era permitir llamadas del service-role (que también tienen
--    auth.uid() NULL, ya que su JWT no lleva `sub`) — pero una llamada
--    anónima con la anon key TAMBIÉN tiene auth.uid() NULL, así que
--    cualquiera sin sesión podía invocar
--    `rpc/admin_set_business_status {p_id, p_status:'active'}` (o
--    admin_set_rider_status) sin loguearse y aprobar/suspender cualquier
--    comercio o rider. Se corrige comprobando `auth.role() = 'service_role'`
--    en vez de `auth.uid() IS NULL` — eso sí distingue una llamada
--    server-side de una anónima (la anon key tiene auth.role()='anon').
--
-- 3) admin_create_business_for_user no tenía NINGÚN chequeo de
--    autorización y estaba GRANTeada a `anon`. Cualquiera, sin sesión,
--    podía crear un comercio para el owner_id que eligiera (forzando
--    profiles.role='business' de esa cuenta) saltándose toda la
--    validación de register_as_business. Se agrega el mismo chequeo que en
--    (2) y se revoca el EXECUTE de `anon`.
--
-- 4) businesses_owner_update / riders_own_update (RLS) no tenían
--    WITH CHECK, así que el dueño de un comercio (o un rider) podía hacer
--    PATCH directo sobre su propia fila y cambiar columnas que solo
--    deberían tocar las RPCs de admin: businesses.status,
--    commission_rate, commission_rate_bonus_until (bypaseando
--    admin_set_business_status/admin_extend_business_bonus) y
--    riders.status (bypaseando admin_set_rider_status). Se agregan
--    triggers BEFORE UPDATE que bloquean esas columnas específicas salvo
--    para admin/service-role. (Ojo: NO se incluyen columnas como
--    is_open_now, location, total_deliveries, rating_avg/rating_count,
--    availability — esas SÍ las actualiza legítimamente el propio dueño/
--    rider desde varias RPCs con su auth.uid() real, bloquearlas rompería
--    esos flujos.)
--
-- 5) rider_is_debt_blocked: sin chequeo de autorización y GRANTeada a
--    `anon`, exponía si cualquier rider (por id) está bloqueado por deuda.
--    Solo se llama internamente desde rider_claim_order (necesita
--    `authenticated`); se revoca `anon`.
--
-- 6) get_business_location: SECURITY DEFINER sin respetar el mismo gate de
--    businesses_public_read_active (status='active' OR owner OR admin),
--    exponía la ubicación exacta de comercios pending_approval/suspended a
--    cualquiera. Se agrega el mismo chequeo.

DROP POLICY IF EXISTS riders_select_authenticated ON public.riders;

CREATE OR REPLACE FUNCTION public.admin_set_business_status(p_id uuid, p_status business_status)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_row businesses;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  UPDATE businesses
  SET status = p_status,
      commission_rate_bonus_until = CASE
        WHEN p_status = 'active' AND commission_rate_bonus_until IS NULL
          THEN now() + interval '3 months'
        ELSE commission_rate_bonus_until
      END,
      updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Comercio inexistente.';
  END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.admin_set_rider_status(p_id uuid, p_status rider_status)
RETURNS riders
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_row riders;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  UPDATE riders
  SET status = p_status, updated_at = now()
  WHERE id = p_id
  RETURNING * INTO v_row;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rider inexistente.';
  END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.admin_create_business_for_user(p_owner_id uuid, p_full_name text, p_name text, p_phone text, p_category_slug text, p_street text, p_number text DEFAULT NULL::text, p_neighborhood text DEFAULT NULL::text, p_description text DEFAULT NULL::text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  v_cat_id uuid; v_slug text; v_base_slug text; v_n int := 0; v_biz_id uuid;
BEGIN
  IF auth.role() <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  SELECT id INTO v_cat_id FROM categories WHERE slug = p_category_slug;
  IF v_cat_id IS NULL THEN RAISE EXCEPTION 'Categoría inválida.'; END IF;
  UPDATE profiles SET full_name = trim(p_full_name), role = 'business' WHERE id = p_owner_id;
  v_base_slug := regexp_replace(lower(extensions.unaccent(trim(p_name))), '[^a-z0-9]+', '-', 'g');
  v_base_slug := regexp_replace(v_base_slug, '(^-+|-+$)', '', 'g');
  IF v_base_slug = '' THEN v_base_slug := 'comercio'; END IF;
  v_slug := v_base_slug;
  WHILE EXISTS (SELECT 1 FROM businesses WHERE slug = v_slug) LOOP
    v_n := v_n + 1; v_slug := v_base_slug || '-' || v_n;
  END LOOP;
  INSERT INTO businesses (owner_id, category_id, name, slug, phone, street, number, neighborhood, description, location, status)
  VALUES (p_owner_id, v_cat_id, trim(p_name), v_slug, trim(p_phone), trim(p_street),
    NULLIF(trim(COALESCE(p_number,'')), ''), NULLIF(trim(COALESCE(p_neighborhood,'')), ''),
    NULLIF(trim(COALESCE(p_description,'')), ''),
    ST_SetSRID(ST_MakePoint(-55.1199, -27.4878), 4326)::geography, 'pending_approval')
  RETURNING id INTO v_biz_id;
  RETURN v_biz_id;
END $$;

REVOKE EXECUTE ON FUNCTION public.admin_create_business_for_user(uuid, text, text, text, text, text, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.admin_set_business_status(uuid, business_status) FROM anon;
REVOKE EXECUTE ON FUNCTION public.admin_set_rider_status(uuid, rider_status) FROM anon;
REVOKE EXECUTE ON FUNCTION public.rider_is_debt_blocked(uuid) FROM anon;

CREATE OR REPLACE FUNCTION public.get_business_location(p_business_id uuid)
RETURNS json
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $$
  SELECT json_build_object(
    'lat', ST_Y(location::geometry),
    'lng', ST_X(location::geometry)
  )
  FROM businesses
  WHERE id = p_business_id
    AND (status = 'active' OR owner_id = auth.uid() OR public.is_admin());
$$;

CREATE OR REPLACE FUNCTION public.guard_businesses_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.commission_rate IS DISTINCT FROM OLD.commission_rate
     OR NEW.commission_rate_bonus_until IS DISTINCT FROM OLD.commission_rate_bonus_until
  THEN
    RAISE EXCEPTION 'No autorizado a modificar el estado o la comisión del comercio directamente.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_businesses_admin_columns_trg ON public.businesses;
CREATE TRIGGER guard_businesses_admin_columns_trg
  BEFORE UPDATE ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION public.guard_businesses_admin_columns();

CREATE OR REPLACE FUNCTION public.guard_riders_admin_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'No autorizado a modificar el estado del rider directamente.';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS guard_riders_admin_columns_trg ON public.riders;
CREATE TRIGGER guard_riders_admin_columns_trg
  BEFORE UPDATE ON public.riders
  FOR EACH ROW EXECUTE FUNCTION public.guard_riders_admin_columns();
