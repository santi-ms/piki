-- Aviso por push del giro gratis de los viernes.
--
-- La rueda de los viernes existía pero había que acordarse de entrar a
-- /ruleta. El modal in-app avisa al que entra; esto alcanza al que no.
--
-- Va por pg_cron -> pg_net -> /api/cron/ruleta-viernes, el mismo camino que el
-- barrido de pedidos trabados (migración 90) y por la misma razón: mandar push
-- necesita web-push y FCM, que no se pueden llamar desde adentro de Postgres.

-- ── Quiénes reciben el aviso ────────────────────────────────────────────────
--
-- La condición de "todavía no giró esta semana" es copia literal de la que usa
-- wheel_status para habilitar el giro. Tiene que ser la misma expresión: con
-- dos definiciones en paralelo, el aviso terminaría avisándole a gente que ya
-- giró en cuanto una de las dos cambie.
--
-- Sólo entra quien tiene la app instalada (fcm_tokens) o el push web activado
-- (push_subscriptions): son los únicos que pueden recibir algo. Al resto lo
-- agarra el modal cuando abre la app.
CREATE OR REPLACE FUNCTION public.wheel_friday_pending_users()
RETURNS TABLE(user_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT DISTINCT c.user_id
  FROM (
    SELECT t.user_id FROM fcm_tokens t
    UNION
    SELECT s.user_id FROM push_subscriptions s
  ) c
  WHERE NOT EXISTS (
    SELECT 1 FROM wheel_spins w
    WHERE w.user_id = c.user_id
      AND w.kind = 'viernes'
      AND w.created_at >= date_trunc(
        'week', now() AT TIME ZONE 'America/Argentina/Buenos_Aires')
  );
$function$;

REVOKE ALL ON FUNCTION public.wheel_friday_pending_users() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wheel_friday_pending_users() TO service_role;

-- ── Secreto del endpoint ────────────────────────────────────────────────────
--
-- Uno propio y no el de stale_orders: si alguna vez hay que rotar el de
-- pedidos por una filtración, no se cae también el aviso de la ruleta.
INSERT INTO public.piki_cron_config (key, value)
VALUES ('ruleta_viernes_secret', encode(gen_random_bytes(32), 'hex'))
ON CONFLICT (key) DO NOTHING;

-- ── Disparador ──────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.trigger_ruleta_viernes()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'net'
AS $function$
DECLARE
  v_secret text;
  v_url    text;
BEGIN
  SELECT value INTO v_secret
  FROM public.piki_cron_config WHERE key = 'ruleta_viernes_secret';
  IF v_secret IS NULL THEN
    RAISE WARNING 'trigger_ruleta_viernes: falta ruleta_viernes_secret';
    RETURN NULL;
  END IF;

  SELECT value INTO v_url
  FROM public.piki_cron_config WHERE key = 'app_url';
  v_url := COALESCE(v_url, 'https://piki.ar');

  RETURN net.http_post(
    url     := v_url || '/api/cron/ruleta-viernes',
    body    := '{}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 60000
  );
END;
$function$;

-- ── Horario ─────────────────────────────────────────────────────────────────
--
-- pg_cron corre en UTC y Argentina es UTC-3 todo el año (no hay horario de
-- verano desde 2009), así que 21:00 UTC son las 18:00 de acá. El día 5 es
-- viernes en las dos zonas porque 21:00 UTC todavía no cruza la medianoche;
-- cualquier horario posterior a las 21:00 argentinas habría que correrlo al
-- día 6.
--
-- 18:00 es cuando se empieza a decidir qué se come: da tiempo a girar, ver el
-- premio y pedir esa misma noche.
SELECT cron.unschedule('piki-ruleta-viernes')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'piki-ruleta-viernes');

SELECT cron.schedule(
  'piki-ruleta-viernes',
  '0 21 * * 5',
  $$SELECT public.trigger_ruleta_viernes();$$
);
