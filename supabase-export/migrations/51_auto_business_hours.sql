-- El horario que cada comercio carga en business_hours nunca hacía nada
-- automático — el único control real era el toggle manual "Abierto/Cerrado"
-- en el panel, así que un comercio que se olvidaba de tocarlo se quedaba
-- cerrado (o abierto) sin importar el horario que configuró.
--
-- Ahora is_open_now se calcula automático a partir de business_hours cada
-- minuto (mismo pg_cron que ya corre para las cancelaciones). El toggle
-- manual pasa a ser una excepción para casos puntuales: "cerré antes de lo
-- previsto". No permite abrir fuera del horario configurado — si el
-- comercio nunca cargó horarios, se mantiene el comportamiento 100% manual
-- de siempre (compatibilidad hacia atrás).

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS temporarily_closed boolean NOT NULL DEFAULT false;

-- Devuelve true/false si el comercio tiene horario cargado para ahora,
-- o NULL si no cargó ningún horario (ni para hoy ni para el corte de ayer
-- que podría cruzar medianoche) — el caller decide el fallback en ese caso.
CREATE OR REPLACE FUNCTION public.is_within_business_hours(p_business_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path TO 'public'
AS $$
DECLARE
  v_local        timestamp := now() AT TIME ZONE 'America/Argentina/Buenos_Aires';
  v_dow          int := extract(dow from v_local)::int;
  v_prev_dow     int := (v_dow + 6) % 7;
  v_time         time := v_local::time;
  v_today_opens  time;
  v_today_closes time;
  v_today_closed boolean;
  v_yest_opens   time;
  v_yest_closes  time;
  v_yest_closed  boolean;
BEGIN
  SELECT opens_at, closes_at, is_closed
    INTO v_today_opens, v_today_closes, v_today_closed
  FROM business_hours WHERE business_id = p_business_id AND day_of_week = v_dow;

  SELECT opens_at, closes_at, is_closed
    INTO v_yest_opens, v_yest_closes, v_yest_closed
  FROM business_hours WHERE business_id = p_business_id AND day_of_week = v_prev_dow;

  IF v_today_opens IS NULL AND v_yest_opens IS NULL THEN
    RETURN NULL;
  END IF;

  -- Ventana de ayer que cruza medianoche (closes_at <= opens_at) y todavía
  -- no cerró.
  IF v_yest_opens IS NOT NULL AND NOT COALESCE(v_yest_closed, false)
     AND v_yest_closes <= v_yest_opens
     AND v_time < v_yest_closes THEN
    RETURN true;
  END IF;

  IF v_today_opens IS NULL OR COALESCE(v_today_closed, false) THEN
    RETURN false;
  END IF;

  IF v_today_closes > v_today_opens THEN
    RETURN v_time >= v_today_opens AND v_time < v_today_closes;
  END IF;

  -- Ventana de hoy que cruza medianoche: abierto desde que abre en adelante
  -- (la parte "antes de que cierre" ya la cubre el chequeo de ayer arriba).
  RETURN v_time >= v_today_opens;
END;
$$;

-- Recalcula is_open_now para todos los comercios activos con horario
-- cargado. Los que no cargaron horario quedan intactos (siguen 100%
-- manuales). Se llama cada minuto vía pg_cron.
CREATE OR REPLACE FUNCTION public.recompute_businesses_open_state()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count   int := 0;
  v_within  boolean;
  v_effective boolean;
  v_rec     record;
BEGIN
  FOR v_rec IN
    SELECT id, is_open_now, temporarily_closed
    FROM businesses
    WHERE status = 'active'
  LOOP
    v_within := public.is_within_business_hours(v_rec.id);
    IF v_within IS NULL THEN
      CONTINUE;
    END IF;
    v_effective := v_within AND NOT v_rec.temporarily_closed;
    IF v_rec.is_open_now IS DISTINCT FROM v_effective THEN
      UPDATE businesses SET is_open_now = v_effective WHERE id = v_rec.id;
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$$;

-- Reset diario de la excepción "cerré antes de lo previsto" — a la
-- medianoche (hora Argentina) cada comercio vuelve a depender 100% de su
-- horario configurado para el día que arranca.
CREATE OR REPLACE FUNCTION public.reset_temporarily_closed()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_count int;
BEGIN
  UPDATE businesses SET temporarily_closed = false WHERE temporarily_closed = true;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

SELECT cron.schedule(
  'piki-recompute-business-hours',
  '* * * * *',
  $$ SELECT public.recompute_businesses_open_state(); $$
);

SELECT cron.schedule(
  'piki-reset-temporarily-closed',
  '0 3 * * *',
  $$ SELECT public.reset_temporarily_closed(); $$
);
