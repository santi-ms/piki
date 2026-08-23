-- El aviso de la cena pasa a ser de todos los días, a las 20:00 de Argentina.
--
-- Reemplaza al disparo único del 22/08 (trigger_promo_cena_20260822), que se
-- borra más abajo junto con su job.
--
-- 20:00 en Argentina = 23:00 UTC, siempre: el país no mueve el reloj en
-- verano, así que una expresión de cron fija en UTC no se corre nunca. (Ver el
-- mismo razonamiento en lib/utils.ts, formatDateTimeAR.)
--
-- El resguardo que importa: NO se manda si no hay ningún comercio abierto.
-- Invitar a cenar y que la persona abra la app y encuentre todo cerrado es
-- peor que no escribirle — y es el camino más corto a que apague las
-- notificaciones, que es el mismo canal por el que después le avisamos que su
-- pedido salió. is_open_now lo recalcula un cron cada minuto
-- (piki-recompute-business-hours), así que a las 20:00 está al día.
CREATE OR REPLACE FUNCTION public.trigger_promo_cena_diaria()
RETURNS bigint
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'net'
AS $function$
DECLARE
  v_secret   text;
  v_url      text;
  v_abiertos int;
BEGIN
  SELECT count(*) INTO v_abiertos
  FROM businesses b
  JOIN cities c ON c.id = b.city_id
  WHERE b.status = 'active'
    AND coalesce(b.is_open_now, false)
    AND NOT coalesce(b.admin_paused, false)
    AND NOT coalesce(c.is_pre_launch, false)
    AND (b.mp_user_id IS NOT NULL OR b.settles_via_platform)
    AND EXISTS (SELECT 1 FROM products p WHERE p.business_id = b.id);

  IF v_abiertos = 0 THEN
    RAISE NOTICE 'promo-cena: no hay comercios abiertos, no se manda nada';
    RETURN NULL;
  END IF;

  SELECT value INTO v_secret
  FROM public.piki_cron_config WHERE key = 'ruleta_viernes_secret';
  IF v_secret IS NULL THEN
    RAISE WARNING 'promo-cena: falta ruleta_viernes_secret';
    RETURN NULL;
  END IF;

  SELECT value INTO v_url
  FROM public.piki_cron_config WHERE key = 'app_url';
  v_url := COALESCE(v_url, 'https://piki.ar');

  RETURN net.http_post(
    url     := v_url || '/api/cron/promo-push',
    body    := jsonb_build_object(
      'title',   'Es hora de la cena',
      'message', 'Buscá tu comercio favorito y pedí en Piki.',
      'url',     '/inicio',
      -- Tag fijo: si por lo que sea salieran dos, se reemplazan en la bandeja
      -- en vez de apilarse. Nadie quiere tres avisos iguales de la misma app.
      'tag',     'promo-cena'
    ),
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_secret
    ),
    timeout_milliseconds := 60000
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.trigger_promo_cena_diaria() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.trigger_promo_cena_diaria() FROM anon, authenticated;

-- Se va el disparo único del 22/08: ya salió y su expresión de cron volvería
-- el 22/08/2027. El job se desprograma en la consulta que acompaña a esta
-- migración (cron.unschedule no se puede llamar desde acá sin la extensión
-- en el search_path).
DROP FUNCTION IF EXISTS public.trigger_promo_cena_20260822();
