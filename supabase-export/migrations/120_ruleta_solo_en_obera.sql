-- La ruleta corre solo en las ciudades que la tengan habilitada. Hoy, Oberá.
--
-- POR QUÉ. Los premios se bancan con la comisión: al ticket promedio ($15.277)
-- Piki se queda ~$1.878 por pedido y un cupón del 10% cuesta ~$1.528. Con la
-- comisión en 0 —que es como abre Goya— quedan $350 de margen y cualquier
-- premio deja el pedido en rojo: el del 10% pierde $1.178, el del 50% pierde
-- $7.289. Sin este corte, la promo de lanzamiento y la ruleta se suman.
--
-- CÓMO SE DECIDE LA CIUDAD. Por la que la persona tiene elegida en la app (la
-- misma cookie que decide qué comercios ve), más un cerrojo por dirección.
-- No se exige tener dirección cargada a propósito: 19 de las 28 personas que
-- giraron hasta hoy no tienen ninguna, así que pedirla dejaría afuera a dos
-- tercios de los que usan la ruleta en Oberá.

ALTER TABLE public.cities
  ADD COLUMN IF NOT EXISTS wheel_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.cities.wheel_enabled IS
  'Si la ruleta de premios funciona en esta ciudad. Se apaga donde la comisión esté bonificada: sin comisión no hay con qué pagar los premios.';

UPDATE public.cities SET wheel_enabled = true WHERE slug = 'obera';

-- ¿La ciudad elegida tiene ruleta?
--
-- Sin ciudad cae en Oberá, que es lo mismo que hace la app cuando no hay cookie
-- (DEFAULT_CITY_SLUG en src/lib/city.ts). Sin este COALESCE, entre aplicar esta
-- migración y deployar el código que manda la ciudad, la ruleta se apagaría
-- para todo el mundo.
CREATE OR REPLACE FUNCTION public.wheel_city_ok(p_city_slug text)
RETURNS boolean
LANGUAGE sql STABLE
SET search_path TO 'public'
AS $fn$
  SELECT EXISTS (
    SELECT 1 FROM cities c
    WHERE c.slug = COALESCE(p_city_slug, 'obera') AND c.wheel_enabled
  );
$fn$;

-- Cerrojo: alguien de otra ciudad podría cambiar la ciudad elegida y girar. Si
-- tiene direcciones y TODAS caen en ciudades sin ruleta, no gira. Se pide que
-- tenga alguna dirección para no bloquear a quien todavía no cargó ninguna.
CREATE OR REPLACE FUNCTION public.wheel_user_fuera_de_zona(p_user uuid)
RETURNS boolean
LANGUAGE sql STABLE
SET search_path TO 'public'
AS $fn$
  SELECT EXISTS (SELECT 1 FROM addresses a WHERE a.user_id = p_user)
     AND NOT EXISTS (
       SELECT 1 FROM addresses a
       JOIN cities c ON c.name = a.city
       WHERE a.user_id = p_user AND c.wheel_enabled
     );
$fn$;

-- wheel_status y wheel_spin cambian de firma, así que hay que dropearlas: un
-- CREATE OR REPLACE con otra lista de argumentos deja las dos versiones vivas
-- y las llamadas sin argumentos quedan ambiguas.
DROP FUNCTION IF EXISTS public.wheel_status();
DROP FUNCTION IF EXISTS public.wheel_spin(wheel_kind);

CREATE OR REPLACE FUNCTION public.wheel_status(p_city_slug text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_hoy date; v_dow int; v_giro_viernes boolean; v_vouchers int; v_ciudad_ok boolean;
BEGIN
  IF v_user IS NULL THEN RETURN jsonb_build_object('logueado', false); END IF;
  v_hoy := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_dow := EXTRACT(ISODOW FROM v_hoy);

  v_ciudad_ok := wheel_city_ok(p_city_slug) AND NOT wheel_user_fuera_de_zona(v_user);

  SELECT EXISTS (
    SELECT 1 FROM wheel_spins
    WHERE user_id = v_user AND kind = 'viernes'
      AND created_at >= date_trunc('week', now() AT TIME ZONE 'America/Argentina/Buenos_Aires')
  ) INTO v_giro_viernes;

  -- Los giros por crédito se anclan al pedido, así que acá la ciudad sale del
  -- comercio y no de lo que la persona tenga elegido: un pedido hecho en una
  -- ciudad sin ruleta no da giro, se cambie después a donde se cambie.
  SELECT count(*) INTO v_vouchers
  FROM orders o
  JOIN businesses b ON b.id = o.business_id
  JOIN cities ci ON ci.id = b.city_id AND ci.wheel_enabled
  WHERE o.customer_id = v_user
    AND EXTRACT(ISODOW FROM (o.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')) = 7
    AND o.status NOT IN ('pending_payment','cancelled','rejected_by_business')
    AND NOT EXISTS (SELECT 1 FROM wheel_spins w WHERE w.order_id = o.id);

  RETURN jsonb_build_object(
    'logueado', true, 'dia', v_dow, 'ciudad_ok', v_ciudad_ok,
    'viernes', jsonb_build_object(
      'disponible', v_ciudad_ok AND v_dow = 5 AND NOT v_giro_viernes,
      'ya_giro_esta_semana', v_giro_viernes,
      'premios', wheel_prizes('viernes')),
    'creditos', jsonb_build_object(
      'vouchers', v_vouchers,
      'premios', wheel_prizes('creditos'))
  );
END $fn$;

CREATE OR REPLACE FUNCTION public.wheel_spin(
  p_kind wheel_kind,
  p_city_slug text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_user uuid := auth.uid();
  v_hoy date; v_dow int; v_order uuid; v_premios jsonb;
  v_tirada int; v_acum int := 0; v_premio jsonb;
  v_codigo text; v_cupon uuid; v_vence timestamptz; v_p jsonb;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Tenés que iniciar sesión.' USING ERRCODE = '28000';
  END IF;
  v_hoy := (now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date;
  v_dow := EXTRACT(ISODOW FROM v_hoy);

  IF p_kind = 'viernes' THEN
    IF NOT wheel_city_ok(p_city_slug) OR wheel_user_fuera_de_zona(v_user) THEN
      RAISE EXCEPTION 'La ruleta todavía no está disponible en tu ciudad.';
    END IF;
    IF v_dow <> 5 THEN
      RAISE EXCEPTION 'La ruleta de descuentos abre los viernes.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM wheel_spins
      WHERE user_id = v_user AND kind = 'viernes'
        AND created_at >= date_trunc('week', now() AT TIME ZONE 'America/Argentina/Buenos_Aires')
    ) THEN
      RAISE EXCEPTION 'Ya giraste esta semana. Volvé el viernes que viene.';
    END IF;
    v_vence := ((v_hoy + 1)::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires');
  ELSE
    -- El giro por crédito no mira la ciudad elegida: la trae el pedido.
    SELECT o.id INTO v_order
    FROM orders o
    JOIN businesses b ON b.id = o.business_id
    JOIN cities ci ON ci.id = b.city_id AND ci.wheel_enabled
    WHERE o.customer_id = v_user
      AND EXTRACT(ISODOW FROM (o.created_at AT TIME ZONE 'America/Argentina/Buenos_Aires')) = 7
      AND o.status NOT IN ('pending_payment','cancelled','rejected_by_business')
      AND NOT EXISTS (SELECT 1 FROM wheel_spins w WHERE w.order_id = o.id)
    ORDER BY o.created_at LIMIT 1
    FOR UPDATE OF o;
    IF v_order IS NULL THEN
      RAISE EXCEPTION 'No tenés giros disponibles. Pedí un domingo y te ganás uno.';
    END IF;
    v_vence := now() + interval '15 days';
  END IF;

  v_premios := wheel_prizes(p_kind);
  v_tirada  := floor(random() * 100)::int;
  FOR v_p IN SELECT * FROM jsonb_array_elements(v_premios) LOOP
    v_acum := v_acum + (v_p->>'peso')::int;
    IF v_tirada < v_acum THEN v_premio := v_p; EXIT; END IF;
  END LOOP;
  IF v_premio IS NULL THEN v_premio := v_premios->0; END IF;

  v_codigo := 'RULETA-' || upper(substr(replace(gen_random_uuid()::text,'-',''), 1, 8));

  INSERT INTO coupons (
    code, description, type, value, min_order_amount, max_discount,
    max_uses, max_uses_per_user, valid_from, valid_until, is_active
  ) VALUES (
    v_codigo, v_premio->>'label', (v_premio->>'tipo')::coupon_type,
    (v_premio->>'valor')::numeric,
    NULLIF(v_premio->>'minimo','null')::numeric,
    NULLIF(v_premio->>'tope','null')::numeric,
    1, 1, now(), v_vence, true
  ) RETURNING id INTO v_cupon;

  INSERT INTO wheel_spins (user_id, kind, order_id, coupon_id, prize_label)
  VALUES (v_user, p_kind, v_order, v_cupon, v_premio->>'label');

  RETURN jsonb_build_object(
    'ok', true, 'label', v_premio->>'label', 'codigo', v_codigo,
    'vence', v_vence, 'minimo', NULLIF(v_premio->>'minimo','null'),
    'indice', (SELECT ord - 1 FROM jsonb_array_elements(v_premios) WITH ORDINALITY t(val, ord)
                WHERE val->>'label' = v_premio->>'label' LIMIT 1)
  );
END $fn$;

-- El push de los viernes no puede despertar a quien no puede girar. Acá no hay
-- ciudad elegida (corre desde un cron, sin sesión), así que se usa la dirección.
CREATE OR REPLACE FUNCTION public.wheel_friday_pending_users()
RETURNS TABLE(user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
  SELECT DISTINCT c.user_id
  FROM (
    SELECT t.user_id FROM fcm_tokens t
    UNION
    SELECT s.user_id FROM push_subscriptions s
  ) c
  WHERE NOT public.wheel_user_fuera_de_zona(c.user_id)
    AND NOT EXISTS (
      SELECT 1 FROM wheel_spins w
      WHERE w.user_id = c.user_id
        AND w.kind = 'viernes'
        AND w.created_at >= date_trunc(
          'week', now() AT TIME ZONE 'America/Argentina/Buenos_Aires')
    );
$fn$;

-- Los permisos se pierden al dropear, así que se reponen tal cual estaban.
GRANT EXECUTE ON FUNCTION public.wheel_status(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wheel_spin(wheel_kind, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wheel_city_ok(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.wheel_user_fuera_de_zona(uuid) TO anon, authenticated, service_role;
