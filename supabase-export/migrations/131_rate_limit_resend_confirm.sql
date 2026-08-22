-- El scope "resend-confirm" (reenviar el mail de confirmación) no estaba en la
-- tabla de límites de check_rate_limit, así que caía al default conservador de
-- la migración 102: 5 cada 300 segundos.
--
-- El código lo llama con rateLimit("resend-confirm", 3, 600), pero desde la 102
-- p_max y p_window_seconds se IGNORAN — quien decide es el servidor. O sea que
-- el límite real era 5 cada 5 minutos y no 3 cada 10, que es lo que el llamador
-- cree estar pidiendo.
--
-- Se lo alinea con "forgot", que es exactamente el mismo caso: un mail
-- transaccional a una casilla que alguien puede pedir de más, con costo por
-- envío en Resend y daño de reputación del dominio si rebota.
--
-- Lo único que cambia respecto de la 102 es la fila nueva; el resto del cuerpo
-- va idéntico para no perder nada al reemplazar la función.

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_key text,
  p_max integer,          -- ignorado, se conserva por compatibilidad
  p_window_seconds integer -- ignorado, se conserva por compatibilidad
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_row rate_limits;
  v_scope text := split_part(p_key, ':', 1);
  v_max int;
  v_window int;
  v_window_start timestamptz;
BEGIN
  SELECT t.m, t.w INTO v_max, v_window
  FROM (VALUES
    ('login',            10,  300),
    ('signup',            5,  600),
    ('forgot',            3,  600),
    ('resend-confirm',    3,  600),
    ('checkout',          8,  300),
    ('validate-coupon',  15,  300),
    ('delete-account',    3,  600),
    ('menu-scan',        12, 3600),
    ('chat-message',     30,  300)
  ) AS t(s, m, w)
  WHERE t.s = v_scope;

  -- Scope que no está en la tabla: no se deja pasar libre.
  v_max := COALESCE(v_max, 5);
  v_window := COALESCE(v_window, 300);

  v_window_start := now() - make_interval(secs => v_window);

  -- Limpieza oportunista (1% de las llamadas) — barata, evita que la tabla
  -- crezca sin control.
  IF random() < 0.01 THEN
    DELETE FROM rate_limits WHERE window_start < now() - make_interval(secs => 3600);
  END IF;

  SELECT * INTO v_row FROM rate_limits WHERE key = p_key FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO rate_limits (key, count, window_start)
    VALUES (p_key, 1, now());
    RETURN true;
  END IF;

  IF v_row.window_start < v_window_start THEN
    UPDATE rate_limits
       SET count = 1, window_start = now()
     WHERE key = p_key;
    RETURN true;
  END IF;

  IF v_row.count >= v_max THEN
    RETURN false;
  END IF;

  UPDATE rate_limits SET count = count + 1 WHERE key = p_key;
  RETURN true;
END $function$;

COMMENT ON FUNCTION public.check_rate_limit IS
  'Los límites los decide el servidor por scope; p_max y p_window_seconds se ignoran.';

-- Postgres otorga EXECUTE a PUBLIC por defecto: hay que sacarlo explícitamente
-- después de cada CREATE OR REPLACE (lección de la migración 125). Sólo el
-- service role la ejecuta — src/lib/rate-limit.ts usa getAdminClient().
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;
