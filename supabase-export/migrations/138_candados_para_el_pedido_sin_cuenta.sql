-- Candados previos al "pedido sin cuenta".
--
-- Se va a habilitar que una persona pida SIN registrarse, usando el login
-- anónimo de Supabase (se le crea un usuario real con is_anonymous = true, pero
-- nunca ve un formulario). Eso deja el modelo de datos intacto —customer_id,
-- addresses.user_id y el RLS siguen funcionando igual— pero abre tres puertas
-- que hay que cerrar ANTES de prender el interruptor.
--
-- Al 25/08/2026 no hay ningún usuario anónimo en la base, así que TODO esto es
-- inerte: no cambia una sola cosa de lo que pasa hoy. Es a propósito. Los
-- candados van primero y la puerta después.
--
-- Aplicado en producción el 25/08/2026 en dos pasos
-- (candado_efectivo_para_invitados + candado_cupones_y_ruleta_para_invitados).

-- ── Quién es un invitado ─────────────────────────────────────────────────
-- Lee auth.users en vez del claim is_anonymous del JWT a propósito: el claim
-- puede faltar en un token viejo, y cuando el INSERT viene de la service role
-- no hay JWT del cliente. La tabla siempre dice la verdad.
CREATE OR REPLACE FUNCTION public.es_usuario_anonimo(p_user uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'auth'
AS $function$
  SELECT COALESCE((SELECT u.is_anonymous FROM auth.users u WHERE u.id = p_user), false);
$function$;

REVOKE ALL ON FUNCTION public.es_usuario_anonimo(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.es_usuario_anonimo(uuid) TO authenticated, service_role;

-- ── 1. Un invitado no paga en efectivo ───────────────────────────────────
-- POR QUÉ ACÁ Y NO EN EL CHECKOUT: create_order tiene EXECUTE para anon y
-- authenticated, o sea que se le puede pegar por POST /rest/v1/rpc/create_order
-- con la clave pública que viaja dentro de la app, sin pasar por ninguna
-- pantalla. Esconder el botón de efectivo no es una validación. Este trigger es
-- BEFORE INSERT ON orders: por acá pasan create_order, la service role, el REST
-- y psql. No hay forma de entrar por otro lado.
--
-- POR QUÉ IMPORTA: en efectivo el pedido nace en 'pending_business' —la cocina
-- arranca y el repartidor sale— y recién se cobra en la puerta. Si el que pidió
-- es una cuenta descartable sin mail ni teléfono verificado y no aparece, el
-- comercio ya cocinó, el repartidor ya viajó, y no hay a quién reclamarle ni a
-- quién bloquear.
CREATE OR REPLACE FUNCTION public.enforce_business_accepts_cash()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.payment_method <> 'cash' THEN
    RETURN NEW;
  END IF;

  -- Va primero: es el que protege plata que ya se gastó (comida cocinada +
  -- viaje del repartidor), no una preferencia del comercio.
  IF public.es_usuario_anonimo(NEW.customer_id) THEN
    RAISE EXCEPTION 'Para pagar en efectivo necesitás una cuenta. Podés pagar este pedido con Mercado Pago.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF NOT COALESCE(
       (SELECT accepts_cash FROM businesses WHERE id = NEW.business_id),
       true
     )
  THEN
    RAISE EXCEPTION 'Este comercio no acepta pagos en efectivo.'
      USING ERRCODE = 'check_violation';
  END IF;

  IF public.business_is_debt_blocked(NEW.business_id) THEN
    RAISE EXCEPTION 'Este comercio no está aceptando pagos en efectivo por el momento. Podés pagar con Mercado Pago.'
      USING ERRCODE = 'check_violation';
  END IF;

  RETURN NEW;
END $function$;

-- ── 2 y 3. Un invitado no usa cupones ni gira la ruleta ──────────────────
-- POR QUÉ: los dos límites que protegen esa plata se cuentan POR USUARIO
-- (coupons.max_uses_per_user contra coupon_usages.user_id; "ya giraste esta
-- semana" contra wheel_spins.user_id). Una cuenta anónima se saca en una
-- llamada y sin dato alguno, así que "uno por persona" pasaría a ser "uno por
-- vez que borrás los datos del navegador". Cada giro acuña un cupón real y cada
-- cupón de bienvenida son $2.500 que salen enteros de Piki.
--
-- Reemplazos de texto sobre las definiciones vivas, con comprobación: si alguna
-- subcadena no está donde se espera, ABORTA y no se aplica nada. Es más seguro
-- que copiar funciones de 70 líneas para cambiarles cuatro.
DO $mig$
DECLARE
  d text;
  previo text;
BEGIN
  -- validate_coupon: la de 2 argumentos delega en la de 3, así que con tocar
  -- una alcanza. Y create_order llama a validate_coupon y hace RAISE si vuelve
  -- ok=false, así que el checkout queda tapado por el mismo cambio.
  SELECT pg_get_functiondef('public.validate_coupon(text,numeric,uuid)'::regprocedure) INTO d;
  previo := d;
  d := replace(d,
    '  IF v_user IS NULL THEN' || E'\n' ||
    '    RETURN jsonb_build_object(''ok'', false, ''error'', ''Tenés que iniciar sesión.'');' || E'\n' ||
    '  END IF;',
    '  IF v_user IS NULL THEN' || E'\n' ||
    '    RETURN jsonb_build_object(''ok'', false, ''error'', ''Tenés que iniciar sesión.'');' || E'\n' ||
    '  END IF;' || E'\n\n' ||
    '  -- Los cupones son de a uno por persona, y una cuenta anónima no es una' || E'\n' ||
    '  -- persona: es un botón que se aprieta de nuevo.' || E'\n' ||
    '  IF public.es_usuario_anonimo(v_user) THEN' || E'\n' ||
    '    RETURN jsonb_build_object(' || E'\n' ||
    '      ''ok'', false,' || E'\n' ||
    '      ''error'', ''Creá tu cuenta para usar cupones.''' || E'\n' ||
    '    );' || E'\n' ||
    '  END IF;');
  IF d = previo THEN RAISE EXCEPTION 'validate_coupon: no se encontro el chequeo de sesion'; END IF;
  EXECUTE d;

  SELECT pg_get_functiondef('public.wheel_spin(wheel_kind,text)'::regprocedure) INTO d;
  previo := d;
  d := replace(d,
    '  IF v_user IS NULL THEN' || E'\n' ||
    '    RAISE EXCEPTION ''Tenés que iniciar sesión.'' USING ERRCODE = ''28000'';' || E'\n' ||
    '  END IF;',
    '  IF v_user IS NULL THEN' || E'\n' ||
    '    RAISE EXCEPTION ''Tenés que iniciar sesión.'' USING ERRCODE = ''28000'';' || E'\n' ||
    '  END IF;' || E'\n' ||
    '  -- Cada giro acuña un cupón de verdad. Con cuentas descartables, un script' || E'\n' ||
    '  -- se lleva la ruleta entera.' || E'\n' ||
    '  IF public.es_usuario_anonimo(v_user) THEN' || E'\n' ||
    '    RAISE EXCEPTION ''Creá tu cuenta para girar la ruleta.'' USING ERRCODE = ''28000'';' || E'\n' ||
    '  END IF;');
  IF d = previo THEN RAISE EXCEPTION 'wheel_spin: no se encontro el chequeo de sesion'; END IF;
  EXECUTE d;

  -- wheel_status devuelve logueado:false para que la pantalla ni le ofrezca
  -- girar: es peor mostrar la ruleta y frenarla con un error al final.
  SELECT pg_get_functiondef('public.wheel_status(text)'::regprocedure) INTO d;
  previo := d;
  d := replace(d,
    '  IF v_user IS NULL THEN RETURN jsonb_build_object(''logueado'', false); END IF;',
    '  IF v_user IS NULL OR public.es_usuario_anonimo(v_user) THEN' || E'\n' ||
    '    RETURN jsonb_build_object(''logueado'', false);' || E'\n' ||
    '  END IF;');
  IF d = previo THEN RAISE EXCEPTION 'wheel_status: no se encontro el chequeo de sesion'; END IF;
  EXECUTE d;
END
$mig$;

-- Probado el 25/08/2026 sobre datos reales, dentro de una transacción que se
-- revirtió: un cliente real sigue pudiendo pedir en efectivo; el mismo usuario
-- marcado como anónimo rebota en efectivo, no puede usar cupones, no puede
-- girar y wheel_status le dice logueado:false — pero SÍ puede pedir pagando con
-- Mercado Pago, que es exactamente lo que se quiere.
