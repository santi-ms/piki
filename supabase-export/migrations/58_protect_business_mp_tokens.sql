-- CRÍTICO (seguridad): mp_access_token / mp_refresh_token / mp_token_expires_at
-- de la tabla businesses eran legibles por cualquiera con la anon key (el
-- GRANT SELECT era a nivel de tabla completa y la policy businesses_public_read_active
-- deja ver toda fila activa). Con el access_token de un comercio se opera su
-- cuenta de Mercado Pago (ver pagos, emitir reembolsos). Confirmado leyendo
-- la base como rol anon.
--
-- En Postgres no se puede revocar el SELECT de una sola columna si existe un
-- GRANT a nivel de tabla: hay que revocar el de tabla y re-otorgar columna por
-- columna. Re-otorgamos TODO menos las 5 sensibles (los 3 tokens + cuit +
-- dni_responsable_url), que solo se leen server-side vía service-role
-- (preference/route.ts, orders/refund.ts, panel admin-piki) — verificado que
-- ninguna query del cliente las lee, y no hay ningún select("*") sobre
-- businesses. mp_user_id se mantiene legible porque el home lo usa para saber
-- si un comercio puede cobrar.
REVOKE SELECT ON public.businesses FROM anon, authenticated;
GRANT SELECT (
  id, owner_id, category_id, name, slug, description, logo_url, cover_url,
  phone, email, street, number, neighborhood, city, location, status,
  commission_rate, min_order_amount, avg_prep_time_minutes, rating_avg,
  rating_count, is_open_now, accepts_scheduled, created_at, updated_at,
  delivery_radius_km, commission_rate_bonus_until, mp_user_id, return_policy,
  sort_order, city_id, settles_via_platform, temporarily_closed
) ON public.businesses TO anon, authenticated;
