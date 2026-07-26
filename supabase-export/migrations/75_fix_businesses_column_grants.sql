-- CRÍTICO (seguridad): restaurar el SELECT por columnas de businesses.
--
-- La migración 58 revocó el SELECT a nivel tabla y lo re-otorgó columna por
-- columna, ocultando 5 columnas sensibles (mp_access_token, mp_refresh_token,
-- mp_token_expires_at, cuit, dni_responsable_url) de anon/authenticated.
--
-- Después se agregaron dos columnas nuevas (commission_rate_bonus en la mig 73
-- y accepts_cash en la 74) que NO quedaron en ese grant por columnas → el
-- cliente no podía seleccionarlas y /inicio y /admin fallaban con
-- "permission denied for table businesses" (42501).
--
-- Un GRANT SELECT a nivel tabla arreglaría la carga pero reexpondría los
-- tokens. La forma correcta es revocar cualquier SELECT de tabla y volver a
-- otorgar SOLO las columnas seguras, ahora incluyendo las dos nuevas.
--
-- NOTA para el futuro: cada columna nueva de businesses que deba leer el
-- cliente hay que sumarla acá; si no, esa lectura vuelve a fallar con 42501.

REVOKE SELECT ON public.businesses FROM anon, authenticated;
GRANT SELECT (
  id, owner_id, category_id, name, slug, description, logo_url, cover_url,
  phone, email, street, number, neighborhood, city, location, status,
  commission_rate, commission_rate_bonus, min_order_amount,
  avg_prep_time_minutes, rating_avg, rating_count, is_open_now,
  accepts_scheduled, accepts_cash, created_at, updated_at, delivery_radius_km,
  commission_rate_bonus_until, mp_user_id, return_policy, sort_order, city_id,
  settles_via_platform, temporarily_closed
) ON public.businesses TO anon, authenticated;
