-- Dos agujeros que estaban abiertos EN PRODUCCIÓN, sin relación con el pedido
-- sin cuenta. Aparecieron mapeando eso, pero se arreglan igual.
--
-- (1) Cualquiera podía bajarse TODOS los códigos de cupón activos con la clave
--     pública que viaja dentro de la app:
--         GET /rest/v1/coupons?is_active=eq.true
--     La policy coupons_public_read_active daba SELECT sobre toda la tabla a
--     cualquiera, con sesión o sin ella.
--
-- (2) validate_coupon nunca cruzaba el cupón contra quién lo había ganado, así
--     que el primero que tipeaba un RULETA-XXXXXXXX se lo quedaba.
--
-- Juntos: leer los códigos ajenos y gastarlos. Al 25/08/2026 había 1 cupón de
-- ruleta vivo, así que el daño acumulado es chico — pero cada viernes se acuñan
-- nuevos, así que el agujero crecía solo.

-- ── El cupón de la ruleta es de quien lo ganó ────────────────────────────
DO $mig$
DECLARE
  d text; previo text;
BEGIN
  SELECT pg_get_functiondef('public.validate_coupon(text,numeric,uuid)'::regprocedure) INTO d;
  previo := d;
  d := replace(d,
    '  IF NOT v_coupon.is_active THEN',
    '  -- Un cupón nacido de un giro de la ruleta sólo lo puede usar quien giró.' || E'\n' ||
    '  -- Sin esto alcanzaba con conocer el código, y los códigos se podían' || E'\n' ||
    '  -- listar. Se pregunta por wheel_spins y no por un campo del cupón para no' || E'\n' ||
    '  -- tocar el esquema: la ruleta ya deja ahí quién ganó qué.' || E'\n' ||
    '  IF EXISTS (SELECT 1 FROM wheel_spins w WHERE w.coupon_id = v_coupon.id)' || E'\n' ||
    '     AND NOT EXISTS (' || E'\n' ||
    '       SELECT 1 FROM wheel_spins w' || E'\n' ||
    '       WHERE w.coupon_id = v_coupon.id AND w.user_id = v_user' || E'\n' ||
    '     ) THEN' || E'\n' ||
    '    RETURN jsonb_build_object(''ok'', false, ''error'', ''Este cupón es de otra persona.'');' || E'\n' ||
    '  END IF;' || E'\n\n' ||
    '  IF NOT v_coupon.is_active THEN');
  IF d = previo THEN RAISE EXCEPTION 'validate_coupon: no se encontro el chequeo de is_active'; END IF;
  EXECUTE d;
END
$mig$;

-- ── Que no se puedan listar los códigos ──────────────────────────────────
-- El único lugar de la app que leía la tabla con la clave pública era la card
-- de "tenés un cupón de bienvenida" del inicio (getActiveWelcomeCouponId en
-- src/lib/queries.ts), y sólo necesita saber si UN código puntual está activo.
-- Eso pasa a una función que devuelve el id y nada más: no expone el código de
-- nadie. El panel de admin lee con la service role, así que no se entera.
CREATE OR REPLACE FUNCTION public.welcome_coupon_id(p_code text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT c.id FROM coupons c
  WHERE upper(c.code) = upper(p_code)
    AND c.is_active
    AND c.business_id IS NULL
  LIMIT 1;
$function$;

REVOKE ALL ON FUNCTION public.welcome_coupon_id(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.welcome_coupon_id(text) TO anon, authenticated, service_role;

-- Quedan coupons_owner_read (el comercio ve los suyos) y coupons_admin_all. Un
-- cliente común deja de ver filas, que es lo correcto: los cupones se usan
-- tipeándolos, no listándolos.
DROP POLICY IF EXISTS coupons_public_read_active ON public.coupons;
REVOKE SELECT ON public.coupons FROM anon;

-- Probado el 25/08/2026 sobre un cupón de ruleta real, en una transacción que
-- se revirtió: a un tercero lo rebota con "Este cupón es de otra persona"; al
-- dueño lo deja pasar ese chequeo (después falla por vencido, que es correcto);
-- un cupón que no viene de la ruleta no se ve afectado.
