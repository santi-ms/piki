-- get_advisors (security) flagged 8 funciones sin SET search_path fijo —
-- "function_search_path_mutable". Para funciones SECURITY DEFINER esto es
-- un vector real de hijacking: si alguna vez existiera un rol con permiso
-- de CREATE en algún schema que termine antes que 'public' en el
-- search_path de la sesión, podría sombrear una tabla/función usada sin
-- calificar adentro de la SECURITY DEFINER y hacer que corra código propio
-- con los privilegios del dueño de la función. is_admin() y my_role() son
-- primitivas de autorización — son las que más importa fijar. Se agrega
-- SET search_path TO 'public' a las 8 sin tocar ninguna otra lógica.

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.my_role()
RETURNS user_role
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.admin_set_business_status(p_id uuid, p_status business_status)
RETURNS businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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
SET search_path TO 'public'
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

CREATE OR REPLACE FUNCTION public.prevent_role_self_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_user IN ('postgres', 'supabase_admin') THEN RETURN NEW; END IF;
    IF auth.uid() IS NOT NULL AND EXISTS (
      SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin'
    ) THEN RETURN NEW; END IF;
    RAISE EXCEPTION 'No podés cambiar tu rol.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.geog_lat(g geography)
RETURNS double precision
LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path TO 'public'
AS $$
  SELECT ST_Y(g::geometry)
$$;

CREATE OR REPLACE FUNCTION public.geog_lng(g geography)
RETURNS double precision
LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path TO 'public'
AS $$
  SELECT ST_X(g::geometry)
$$;
