-- is_within_business_hours soportaba UNA sola franja por día (SELECT ... INTO
-- escalar), así que no podía representar el típico horario argentino con cierre
-- de siesta (ej. 10:30–13:00 y 19:00–23:59). Se reescribe para evaluar TODAS
-- las franjas del día (y las de ayer que cruzan medianoche), devolviendo true
-- si "ahora" cae en alguna. Mantiene el contrato: NULL = sin horarios cargados
-- (modo manual), false = cerrado. Lo usa recompute_businesses_open_state (cron
-- cada minuto) y toggleOpenAction.
CREATE OR REPLACE FUNCTION public.is_within_business_hours(p_business_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_local    timestamp := now() AT TIME ZONE 'America/Argentina/Buenos_Aires';
  v_dow      int  := extract(dow from v_local)::int;
  v_prev_dow int  := (v_dow + 6) % 7;
  v_time     time := v_local::time;
  v_has_today boolean;
  v_has_prev  boolean;
BEGIN
  -- Si no hay ninguna franja para hoy ni para ayer, el comercio no cargó
  -- horarios → modo manual (NULL), el cron no lo toca.
  SELECT EXISTS (SELECT 1 FROM business_hours WHERE business_id = p_business_id AND day_of_week = v_dow)
    INTO v_has_today;
  SELECT EXISTS (SELECT 1 FROM business_hours WHERE business_id = p_business_id AND day_of_week = v_prev_dow)
    INTO v_has_prev;

  IF NOT v_has_today AND NOT v_has_prev THEN
    RETURN NULL;
  END IF;

  -- Abierto si AHORA cae en alguna franja de HOY. Franja normal:
  -- opens <= now < closes. Franja que cruza medianoche (closes <= opens):
  -- abierta desde opens hasta el fin del día.
  IF EXISTS (
    SELECT 1 FROM business_hours bh
    WHERE bh.business_id = p_business_id
      AND bh.day_of_week = v_dow
      AND NOT COALESCE(bh.is_closed, false)
      AND (
        (bh.closes_at > bh.opens_at AND v_time >= bh.opens_at AND v_time < bh.closes_at)
        OR (bh.closes_at <= bh.opens_at AND v_time >= bh.opens_at)
      )
  ) THEN
    RETURN true;
  END IF;

  -- También abierto si una franja de AYER cruzó la medianoche y todavía no
  -- cerró (ej. un bar 20:00–02:00, ahora es la 01:00 de hoy).
  IF EXISTS (
    SELECT 1 FROM business_hours bh
    WHERE bh.business_id = p_business_id
      AND bh.day_of_week = v_prev_dow
      AND NOT COALESCE(bh.is_closed, false)
      AND bh.closes_at <= bh.opens_at
      AND v_time < bh.closes_at
  ) THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$function$;
