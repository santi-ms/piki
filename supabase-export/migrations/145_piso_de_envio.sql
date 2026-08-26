-- Un piso para el envío, sin tocar la curva.
--
-- Hasta acá el mínimo que podía pagar alguien era la base ($3.000), que cubre
-- todo lo que esté dentro del radio incluido (1,5 km). Ahora hay un piso
-- aparte: ningún envío sale menos de delivery_fee_min, y de ahí para arriba
-- todo se cobra igual que antes.
--
-- POR QUÉ UN PISO Y NO SUBIR LA BASE. Las dos formas dejan el mínimo en 3.500,
-- pero subir la base movía TODA la tarifa: un viaje de 4 km pasaba de 4.250 a
-- 4.750. Lo que se quería era levantar el mínimo, no aumentar los envíos
-- largos. Con el piso, el efecto llega hasta ~2,5 km (donde la tarifa ya
-- alcanza sola los 3.500) y de ahí en adelante no cambia un peso.
--
--     km     antes    ahora
--    0,5     3.000    3.500
--    1,5     3.000    3.500
--    2,0     3.250    3.500
--    2,5     3.500    3.500
--    2,6     3.550    3.550   ← desde acá, igual
--    4,0     4.250    4.250
--    6,0     7.500    7.500
--
-- Va como setting y no como número escrito en la función: el resto de la
-- tarifa ya es configurable, y el día que suba no tiene que salir un deploy.
--
-- ALCANCE: calc_delivery_fee la llaman create_order y quote_delivery, y nadie
-- más (verificado sobre pg_get_functiondef de todas las funciones del esquema).
-- O sea que el piso vale igual para lo que se le COTIZA al cliente en el
-- checkout y para lo que se le COBRA al confirmar: no hay forma de que se
-- separen.

INSERT INTO platform_settings (key, value)
VALUES ('delivery_fee_min', to_jsonb(3500))
ON CONFLICT (key) DO UPDATE SET value = excluded.value;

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
  v_step numeric;
  v_far_threshold numeric;
  v_per_km_far numeric;
  v_min numeric;
  v_near_km numeric;
  v_far_km numeric;
  v_extra numeric;
begin
  if distance_km is null then return null; end if;

  select (value)::text::numeric into v_base
    from platform_settings where key = 'delivery_fee_base';
  select (value)::text::numeric into v_base_radius
    from platform_settings where key = 'delivery_fee_base_radius_km';
  select (value)::text::numeric into v_per_km
    from platform_settings where key = 'delivery_fee_per_km';
  select (value)::text::numeric into v_step
    from platform_settings where key = 'delivery_fee_step_km';
  select (value)::text::numeric into v_far_threshold
    from platform_settings where key = 'delivery_fee_far_threshold_km';
  select (value)::text::numeric into v_per_km_far
    from platform_settings where key = 'delivery_fee_per_km_far';
  select (value)::text::numeric into v_min
    from platform_settings where key = 'delivery_fee_min';

  v_base := coalesce(v_base, 3000);
  v_base_radius := coalesce(v_base_radius, 1);
  v_per_km := coalesce(v_per_km, 500);
  v_step := coalesce(v_step, 1);
  -- Sin tramo lejano configurado, el umbral queda fuera de cualquier viaje
  -- real y toda la distancia se cobra a la tarifa normal, como antes.
  v_far_threshold := coalesce(v_far_threshold, 1e9);
  v_per_km_far := coalesce(v_per_km_far, v_per_km);
  -- Sin piso configurado, 0: manda la tarifa sola, igual que antes de que el
  -- piso existiera. El default NO repite el 3500 a propósito — un número acá y
  -- otro en platform_settings es la forma más segura de que se desincronicen.
  v_min := coalesce(v_min, 0);

  -- Un umbral por debajo del radio incluido dejaría el tramo normal en
  -- negativo. En ese caso manda el radio: la base sigue cubriendo lo suyo y
  -- todo lo que sobra es lejano.
  v_far_threshold := greatest(v_far_threshold, v_base_radius);

  if distance_km <= v_base_radius then
    return greatest(v_min, v_base);
  end if;

  -- Se redondea el excedente antes de escalonar: la distancia viene de un
  -- cálculo geográfico y sin esto un 1,5000001 km cobraba un escalón entero
  -- de más justo en el borde del radio incluido.
  v_near_km := round(least(distance_km, v_far_threshold) - v_base_radius, 3);
  v_far_km  := round(greatest(distance_km - v_far_threshold, 0), 3);

  if v_near_km <= 0 and v_far_km <= 0 then
    return greatest(v_min, v_base);
  end if;

  -- Cada tramo se escalona por separado. Sumar los km y escalonar una sola vez
  -- cobraría todo el viaje a una tarifa u otra; acá cada km paga la suya.
  v_extra := 0;
  if v_near_km > 0 then
    v_extra := v_extra + ceil(v_near_km / v_step) * (v_per_km * v_step);
  end if;
  if v_far_km > 0 then
    v_extra := v_extra + ceil(v_far_km / v_step) * (v_per_km_far * v_step);
  end if;

  -- El piso se aplica DESPUÉS del redondeo a 50: si mañana el piso no fuera
  -- múltiplo de 50, redondear encima lo movería y dejaría de ser el piso que
  -- se configuró.
  return greatest(v_min, 50 * ceil((v_base + v_extra) / 50.0));
end;
$function$;
