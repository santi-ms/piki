-- Cierre nocturno de la plataforma: de 00:30 a 09:00 (hora argentina) todos
-- los comercios figuran cerrados, tengan el horario que tengan cargado.
--
-- No hay repartidores en esa franja. Un pedido que entra igual queda sin
-- rider, el cliente cancela a los minutos y, si pagó con Mercado Pago, el
-- reembolso suele fallar porque el cobro todavía está "a liberar" en la
-- cuenta del comercio (pedido #308, 01:36).
--
-- La franja vive en platform_settings (cierre_nocturno_desde/hasta) para
-- poder moverla sin migración. Sin alguna de las dos claves no hay cierre.
--
-- Dónde se aplica:
--   · recompute_businesses_open_state (pg_cron, cada minuto): is_open_now en
--     false durante la franja. Los comercios sin horario cargado (manuales)
--     también se cierran, y vuelven a abrir a mano: no hay horario del que
--     saber si a las 9 tienen que estar abiertos.
--   · comercio_abrir_cerrar: abrir desde el panel durante la franja no abre.
--   · create_order: un pedido "para ahora" se rechaza aunque is_open_now
--     todavía no se haya recalculado (hasta un minuto de atraso).
--   · validar_horario_programado: no se puede programar una entrega dentro
--     de la franja. Programar de noche para después de las 9 sigue andando.

INSERT INTO platform_settings (key, value) VALUES
  ('cierre_nocturno_desde', '"00:30"'::jsonb),
  ('cierre_nocturno_hasta', '"09:00"'::jsonb)
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.en_cierre_nocturno(p_at timestamptz DEFAULT now())
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_desde time;
  v_hasta time;
  v_time  time := (p_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::time;
BEGIN
  SELECT (value #>> '{}')::time INTO v_desde
  FROM platform_settings WHERE key = 'cierre_nocturno_desde';
  SELECT (value #>> '{}')::time INTO v_hasta
  FROM platform_settings WHERE key = 'cierre_nocturno_hasta';

  IF v_desde IS NULL OR v_hasta IS NULL OR v_desde = v_hasta THEN
    RETURN false;
  END IF;

  -- Misma convención que business_hours: desde > hasta cruza la medianoche.
  IF v_desde < v_hasta THEN
    RETURN v_time >= v_desde AND v_time < v_hasta;
  END IF;
  RETURN v_time >= v_desde OR v_time < v_hasta;
END;
$function$;

GRANT EXECUTE ON FUNCTION public.en_cierre_nocturno(timestamptz) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.recompute_businesses_open_state()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_count   int := 0;
  v_within  boolean;
  v_effective boolean;
  v_noche   boolean := public.en_cierre_nocturno();
  v_rec     record;
BEGIN
  FOR v_rec IN
    SELECT id, is_open_now, temporarily_closed
    FROM businesses
    WHERE status = 'active'
  LOOP
    v_within := public.is_within_business_hours(v_rec.id);
    IF v_within IS NULL THEN
      -- Comercio manual: fuera de la franja nocturna no se toca.
      IF v_noche AND v_rec.is_open_now THEN
        UPDATE businesses SET is_open_now = false WHERE id = v_rec.id;
        v_count := v_count + 1;
      END IF;
      CONTINUE;
    END IF;
    v_effective := v_within AND NOT v_rec.temporarily_closed AND NOT v_noche;
    IF v_rec.is_open_now IS DISTINCT FROM v_effective THEN
      UPDATE businesses SET is_open_now = v_effective WHERE id = v_rec.id;
      v_count := v_count + 1;
    END IF;
  END LOOP;
  RETURN v_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.comercio_abrir_cerrar(p_business_id uuid, p_abierto boolean)
RETURNS TABLE(is_open_now boolean, temporarily_closed boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
declare
  v_en_horario boolean;
begin
  if not public.puede_operar_comercio(p_business_id) then
    raise exception 'No trabajás en este comercio.' using errcode = '42501';
  end if;

  if p_abierto then
    -- null = el comercio no cargó horarios, o sea manual: se abre.
    v_en_horario := coalesce(
      public.is_within_business_hours(p_business_id), true
    ) and not public.en_cierre_nocturno();
  else
    v_en_horario := false;
  end if;

  return query
  update businesses b
     set temporarily_closed = not p_abierto,
         is_open_now = v_en_horario
   where b.id = p_business_id
  returning b.is_open_now, b.temporarily_closed;
end $function$;

CREATE OR REPLACE FUNCTION public.validar_horario_programado(p_business businesses, p_scheduled_for timestamp with time zone)
RETURNS void
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $function$
declare
  v_local timestamp := p_scheduled_for at time zone 'America/Argentina/Buenos_Aires';
  v_dow   int  := extract(dow from v_local)::int;
  v_time  time := v_local::time;
  v_dia   business_hours;
begin
  if public.en_cierre_nocturno(p_scheduled_for) then
    raise exception 'No hay repartidores a esa hora. Elegí un horario a partir de las %.',
      (select value #>> '{}' from platform_settings where key = 'cierre_nocturno_hasta');
  end if;

  if p_business.solo_encargo then
    if p_business.entrega_desde is null then
      raise exception 'Este comercio todavía no cargó a partir de qué hora entrega.';
    end if;
    -- El día de entrega tiene que ser un día que trabajan.
    select * into v_dia from business_hours
     where business_id = p_business.id and day_of_week = v_dow;
    if not found or coalesce(v_dia.is_closed, false) then
      raise exception 'Este comercio no entrega ese día.';
    end if;
    if v_time < p_business.entrega_desde then
      raise exception 'Este comercio entrega a partir de las %.',
        to_char(p_business.entrega_desde, 'HH24:MI');
    end if;
    return;
  end if;

  -- Comercio común: la hora programada tiene que caer dentro de su horario.
  if not coalesce(public.is_within_business_hours_at(p_business.id, p_scheduled_for), true) then
    raise exception 'El comercio está cerrado a esa hora. Elegí un horario en el que atienda.';
  end if;
end $function$;

-- create_order por reemplazo de texto, como la 147: la función es larga y
-- reescribirla entera pisaría cualquier cambio posterior.
DO $$
DECLARE
  v_def    text;
  v_buscar text := E'IF NOT v_business.is_open_now THEN\n      RAISE EXCEPTION ''El comercio está cerrado.'';\n    END IF;';
  v_nuevo  text := E'IF NOT v_business.is_open_now THEN\n      RAISE EXCEPTION ''El comercio está cerrado.'';\n    END IF;\n    IF public.en_cierre_nocturno() THEN\n      RAISE EXCEPTION ''No hay repartidores en este horario. Volvé a partir de las %.'',\n        (SELECT value #>> ''{}'' FROM platform_settings WHERE key = ''cierre_nocturno_hasta'');\n    END IF;';
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'create_order';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'No existe public.create_order.';
  END IF;

  IF position('en_cierre_nocturno' IN v_def) > 0 THEN
    RAISE NOTICE 'create_order ya chequea el cierre nocturno; no se toca.';
    RETURN;
  END IF;

  IF position(v_buscar IN v_def) = 0 THEN
    RAISE EXCEPTION 'create_order no contiene el chequeo de is_open_now esperado: revisar a mano.';
  END IF;

  EXECUTE replace(v_def, v_buscar, v_nuevo);
END $$;

SELECT public.recompute_businesses_open_state();
