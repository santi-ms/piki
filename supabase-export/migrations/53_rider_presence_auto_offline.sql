-- Un rider que prende "En línea" y después cierra la app, se queda sin
-- batería o pierde señal, seguía figurando "en línea" para siempre — nada
-- lo desconectaba solo. Esto afectaba directo al chequeo que agregamos en
-- create_order (exige al menos un rider online antes de dejar pedir).
--
-- Agrega riders.last_seen_at, que el cliente actualiza cada ~45s mientras
-- tiene alguna pantalla de /rider abierta (ver touchRiderPresenceAction +
-- RiderPresenceHeartbeat). Un cron cada minuto pasa a 'offline' a
-- cualquier rider 'online' cuyo last_seen_at tenga más de 5 minutos —
-- suficiente margen para no desconectar a alguien solo por perderse un par
-- de heartbeats (señal intermitente, app en background un rato), pero
-- corta a los que realmente dejaron de estar presentes.

ALTER TABLE public.riders
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

-- Backfill: los riders que ya están online ahora mismo no tienen que
-- quedar desconectados apenas arranque el cron, antes de que su cliente
-- mande el primer heartbeat.
UPDATE public.riders SET last_seen_at = now()
WHERE availability = 'online' AND last_seen_at IS NULL;

CREATE OR REPLACE FUNCTION public.set_rider_availability(p_avail rider_availability)
RETURNS riders
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
DECLARE v_row riders;
BEGIN
  UPDATE riders SET availability = p_avail, updated_at = now(), last_seen_at = now()
  WHERE user_id = auth.uid()
  RETURNING * INTO v_row;
  IF NOT FOUND THEN RAISE EXCEPTION 'No estás registrado como rider.'; END IF;
  RETURN v_row;
END $$;

CREATE OR REPLACE FUNCTION public.mark_stale_riders_offline()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_count int;
BEGIN
  UPDATE riders
    SET availability = 'offline'
  WHERE availability = 'online'
    AND (last_seen_at IS NULL OR last_seen_at < now() - interval '5 minutes');
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

SELECT cron.schedule(
  'piki-mark-stale-riders-offline',
  '* * * * *',
  $$ SELECT public.mark_stale_riders_offline(); $$
);
