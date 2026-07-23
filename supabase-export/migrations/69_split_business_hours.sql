-- Habilita horario partido (varias franjas por día, ej. mañana + noche con
-- siesta cerrada). El índice único (business_id, day_of_week) permitía una sola
-- franja por día; se elimina. Como el upsert-por-día ya no aplica, el guardado
-- pasa a una RPC atómica (delete + insert en una transacción, con chequeo de
-- dueño) — mantiene la atomicidad sin dejar al comercio sin horarios si se
-- corta la red. is_within_business_hours (mig 68) ya evalúa múltiples franjas.
DROP INDEX IF EXISTS public.business_hours_business_day_unique;

CREATE OR REPLACE FUNCTION public.set_business_hours(p_business_id uuid, p_rows jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM businesses WHERE id = p_business_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM business_hours WHERE business_id = p_business_id;

  INSERT INTO business_hours (business_id, day_of_week, opens_at, closes_at, is_closed)
  SELECT p_business_id,
         (e->>'day_of_week')::int,
         (e->>'opens_at')::time,
         (e->>'closes_at')::time,
         COALESCE((e->>'is_closed')::boolean, false)
  FROM jsonb_array_elements(p_rows) AS e;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_business_hours(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_business_hours(uuid, jsonb) TO authenticated;
