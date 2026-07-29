-- check_rate_limit era decorativa: cualquiera podía resetear su propio límite.
--
-- La función es SECURITY DEFINER, está otorgada a anon y authenticated, y
-- recibe p_max y p_window_seconds DEL LLAMADOR. Con p_window_seconds := 0,
-- v_window_start = now(), así que la comparación "la ventana venció" da
-- verdadera siempre y el contador se reinicia en cada llamada.
--
-- Las claves son determinísticas y derivables (`<scope>:<ip>[:<extra>]`, ver
-- src/lib/rate-limit.ts), así que se podía limpiar el contador propio con una
-- llamada directa a la REST API antes de cada intento. El scope que más duele
-- es menu-scan, que gasta créditos de Anthropic en cada corrida.
--
-- Los límites pasan a estar acá. Se mantienen p_max y p_window_seconds en la
-- firma para no romper a los llamadores, pero se IGNORAN: quien decide es el
-- servidor. Un scope desconocido cae a un límite conservador en vez de quedar
-- sin control.
--
-- El GRANT a anon/authenticated se revoca en una migración aparte, DESPUÉS de
-- desplegar el cambio de src/lib/rate-limit.ts a getAdminClient(): login,
-- signup y forgot se llaman sin sesión, y revocar antes del deploy dejaría a
-- todo el mundo afuera (rateLimit falla cerrado en producción).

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
    UPDATE rate_limits SET count = 1, window_start = now() WHERE key = p_key;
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
