-- Tarifa de envío escalonada por km, con base de $3.000.
--
-- Antes era lineal: base + (km − radio) × por_km, o sea que la tarifa subía de
-- forma continua y a 5 km ya iba $6.500. Ahora escalona de a km entero:
--
--   hasta 1 km   $3.000
--   más de 1 km  $3.500
--   más de 2 km  $4.000
--   más de 3 km  $4.500   … y así, +$500 por km
--
-- Sube el piso ($2.500 → $3.000, que es donde cae la enorme mayoría de los
-- pedidos) y abarata los viajes largos. Con la distribución real de pedidos
-- —29 de 32 por debajo de 3 km— el rider cobra más en casi todos los viajes;
-- sólo pierde en los pocos de más de 3 km.
--
-- El único cambio de fórmula es el ceil() sobre los km excedentes: sin él,
-- 1,2 km cobraba $3.100 en vez de $3.500.
CREATE OR REPLACE FUNCTION public.calc_delivery_fee(distance_km numeric)
RETURNS numeric
LANGUAGE plpgsql
STABLE PARALLEL SAFE
SET search_path TO 'public'
AS $function$
declare
  v_base numeric;
  v_base_radius numeric;
  v_per_km numeric;
  v_extra numeric;
begin
  if distance_km is null then return null; end if;

  select (value)::text::numeric into v_base
    from platform_settings where key = 'delivery_fee_base';
  select (value)::text::numeric into v_base_radius
    from platform_settings where key = 'delivery_fee_base_radius_km';
  select (value)::text::numeric into v_per_km
    from platform_settings where key = 'delivery_fee_per_km';

  v_base := coalesce(v_base, 3000);
  v_base_radius := coalesce(v_base_radius, 1);
  v_per_km := coalesce(v_per_km, 500);

  if distance_km <= v_base_radius then
    return v_base;
  end if;

  -- Escalón por km entero empezado: a 1,2 km ya se paga el tramo completo.
  v_extra := ceil(distance_km - v_base_radius) * v_per_km;
  return 50 * ceil((v_base + v_extra) / 50.0);
end;
$function$;

UPDATE public.platform_settings
   SET value = '3000'::jsonb,
       description = 'Tarifa base de envío en ARS (cubre hasta delivery_fee_base_radius_km).'
 WHERE key = 'delivery_fee_base';

UPDATE public.platform_settings
   SET value = '500'::jsonb,
       description = 'Adicional en ARS por cada km entero empezado más allá del radio base.'
 WHERE key = 'delivery_fee_per_km';
