-- Rendición de flota: la parte de la empresa por cada viaje de sus cadetes.
--
-- DKD reparte cada viaje 25% para la empresa y 75% para el cadete, y hoy esa
-- contabilidad vive en chats de WhatsApp. Piki no mueve esa plata — el cadete
-- cobra su envío completo y le rinde a su empresa por afuera — pero sí puede
-- CALCULARLA para los dos lados: el dueño ve cuánto le corresponde por viaje,
-- por cadete, por día y por mes; el cadete ve cuánto le queda.
--
-- El porcentaje es de la flota, no una constante: otra empresa puede repartir
-- distinto. 0 = sin rendición (no se muestra nada).

ALTER TABLE public.fleets ADD COLUMN company_share_pct numeric NOT NULL DEFAULT 0
  CHECK (company_share_pct >= 0 AND company_share_pct <= 100);

COMMENT ON COLUMN public.fleets.company_share_pct IS
  'Porcentaje del envío de cada viaje que le corresponde a la empresa (DKD: 25). Piki solo lo calcula y muestra: la rendición es entre cadete y empresa, por fuera de la app.';

-- Los permisos por columna de la migración 129 no incluyen columnas nuevas:
-- sin esto, ni el panel del rider podría leer el porcentaje de su empresa.
GRANT SELECT (company_share_pct) ON public.fleets TO anon, authenticated;

UPDATE public.fleets SET company_share_pct = 25 WHERE slug = 'dkd';

-- ── fleet_riders aprende el mes en curso ───────────────────────────────────
-- Viajes y envíos del mes calendario argentino por cadete: es el número que
-- el dueño usa para cobrar su porcentaje a cada uno. Cambia el tipo de
-- retorno, así que hay que soltar la función antes de recrearla.

DROP FUNCTION public.fleet_riders(uuid);

CREATE FUNCTION public.fleet_riders(p_fleet_id uuid)
RETURNS TABLE (
  rider_id uuid,
  nombre text,
  vehicle_type vehicle_type,
  status rider_status,
  availability rider_availability,
  total_deliveries integer,
  rating_avg numeric,
  last_seen_at timestamptz,
  viajes_mes bigint,
  envios_mes numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT r.id, pr.full_name, r.vehicle_type, r.status, r.availability,
         r.total_deliveries, r.rating_avg, r.last_seen_at,
         COALESCE(m.viajes, 0), COALESCE(m.total, 0)
  FROM riders r
  JOIN profiles pr ON pr.id = r.user_id
  LEFT JOIN LATERAL (
    SELECT count(*) AS viajes,
           sum(COALESCE(o.rider_payout_delivery_fee, o.delivery_fee)) AS total
    FROM orders o
    WHERE o.rider_id = r.id
      AND o.status = 'delivered'
      AND date_trunc('month', o.delivered_at AT TIME ZONE 'America/Argentina/Buenos_Aires')
        = date_trunc('month', now() AT TIME ZONE 'America/Argentina/Buenos_Aires')
  ) m ON true
  WHERE r.fleet_id = p_fleet_id
    AND EXISTS (
      SELECT 1 FROM fleets f
      WHERE f.id = p_fleet_id AND f.owner_user_id = auth.uid()
    )
  ORDER BY m.total DESC NULLS LAST, pr.full_name;
$$;

REVOKE ALL ON FUNCTION public.fleet_riders(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fleet_riders(uuid) TO authenticated, service_role;

-- ── Métricas por período ───────────────────────────────────────────────────
-- 'dia' devuelve los últimos 31 días; 'mes', todos los meses con actividad.
-- Fechas en día calendario argentino: un pedido de las 23:50 es de ese día,
-- no del siguiente como diría UTC.

CREATE FUNCTION public.fleet_stats(p_fleet_id uuid, p_agrupar text DEFAULT 'dia')
RETURNS TABLE (
  periodo date,
  viajes bigint,
  total_envios numeric
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT CASE WHEN p_agrupar = 'mes'
           THEN date_trunc('month', o.delivered_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
           ELSE (o.delivered_at AT TIME ZONE 'America/Argentina/Buenos_Aires')::date
         END AS periodo,
         count(*)::bigint AS viajes,
         sum(COALESCE(o.rider_payout_delivery_fee, o.delivery_fee)) AS total_envios
  FROM orders o
  JOIN riders r ON r.id = o.rider_id
  WHERE r.fleet_id = p_fleet_id
    AND o.status = 'delivered'
    AND EXISTS (
      SELECT 1 FROM fleets f
      WHERE f.id = p_fleet_id AND f.owner_user_id = auth.uid()
    )
    AND (p_agrupar = 'mes' OR o.delivered_at > now() - interval '31 days')
  GROUP BY 1
  ORDER BY 1 DESC;
$$;

REVOKE ALL ON FUNCTION public.fleet_stats(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fleet_stats(uuid, text) TO authenticated, service_role;
