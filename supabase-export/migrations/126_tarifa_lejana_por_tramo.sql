-- Tramo lejano en la tarifa de envío: pasado cierto radio, el km vale más.
--
-- El pedido #144 (7,69 km, a un lote sobre la Ruta 5 pasando el aeródromo)
-- cotizó $6.100 de envío y ningún repartidor lo quiso tomar: pedían $13.000.
-- El comercio ya lo había aceptado y estaba cocinando cuando hubo que
-- cancelarlo.
--
-- El repartidor no cobraba de más. La tarifa se abarata por kilómetro
-- realmente recorrido a medida que el viaje se alarga, porque cobra la ida y
-- el rider hace ida y vuelta:
--
--   1,5 km  →  $3.000 / 3,0 km recorridos  =  $1.000 por km
--   4,99 km →  $4.750 / 10,0 km recorridos =    $476 por km
--   7,69 km →  $6.100 / 15,4 km recorridos =    $397 por km
--
-- El viaje largo le paga al rider el 40% de lo que le paga uno corto, y encima
-- lo saca de circulación 40 minutos sin poder encadenar otro pedido. Por eso
-- los rechaza, y hace bien.
--
-- La alternativa que se descartó fue multiplicar el total por 2 pasado el
-- umbral. Llega al mismo precio a 7,69 km, pero crea un acantilado: el #102
-- (4,99 km) seguiría pagando $4.750 y el #124 (5,21 km) pasaría a $9.800 —
-- 220 metros de diferencia, el doble de precio. Hay 5 pedidos reales en esa
-- franja (#124, #140, #117, #35, #97) que se duplicarían de un día para el
-- otro. Escalonar el precio por tramo llega al mismo lugar sin el salto:
-- el km lejano se cobra más caro, pero solo los km que están de más.
--
--   distancia   antes      x2 al total   por tramo (esto)
--   4,99 km     $4.750     $4.750        $4.750
--   5,21 km     $4.900     $9.800        $5.600
--   5,56 km     $5.050     $10.100       $6.400
--   7,69 km     $6.100     $12.200       $12.200
--
-- Con delivery_fee_far_threshold_km alto (o sin la clave) se comporta
-- exactamente como antes, así que se puede apagar sin volver atrás la función.

INSERT INTO public.platform_settings (key, value, description) VALUES
  ('delivery_fee_far_threshold_km', '5',
   'Distancia a partir de la cual el km extra se cobra a delivery_fee_per_km_far. Subirla desactiva el tramo lejano.'),
  ('delivery_fee_per_km_far', '2750',
   'Adicional en ARS por km más allá de delivery_fee_far_threshold_km. Cubre que el viaje largo no encadena otro pedido.')
ON CONFLICT (key) DO UPDATE
  SET value = EXCLUDED.value,
      description = EXCLUDED.description;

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

  v_base := coalesce(v_base, 3000);
  v_base_radius := coalesce(v_base_radius, 1);
  v_per_km := coalesce(v_per_km, 500);
  v_step := coalesce(v_step, 1);
  -- Sin tramo lejano configurado, el umbral queda fuera de cualquier viaje
  -- real y toda la distancia se cobra a la tarifa normal, como antes.
  v_far_threshold := coalesce(v_far_threshold, 1e9);
  v_per_km_far := coalesce(v_per_km_far, v_per_km);

  -- Un umbral por debajo del radio incluido dejaría el tramo normal en
  -- negativo. En ese caso manda el radio: la base sigue cubriendo lo suyo y
  -- todo lo que sobra es lejano.
  v_far_threshold := greatest(v_far_threshold, v_base_radius);

  if distance_km <= v_base_radius then
    return v_base;
  end if;

  -- Se redondea el excedente antes de escalonar: la distancia viene de un
  -- cálculo geográfico y sin esto un 1,5000001 km cobraba un escalón entero
  -- de más justo en el borde del radio incluido.
  v_near_km := round(least(distance_km, v_far_threshold) - v_base_radius, 3);
  v_far_km  := round(greatest(distance_km - v_far_threshold, 0), 3);

  if v_near_km <= 0 and v_far_km <= 0 then
    return v_base;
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

  return 50 * ceil((v_base + v_extra) / 50.0);
end;
$function$;

COMMENT ON FUNCTION public.calc_delivery_fee IS
  'Tarifa de envío por tramos: base hasta delivery_fee_base_radius_km, después delivery_fee_per_km, y pasado delivery_fee_far_threshold_km el km vale delivery_fee_per_km_far.';
