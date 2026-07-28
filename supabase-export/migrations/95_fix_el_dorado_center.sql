-- El Dorado estaba cargada 52 km al este de donde está: center_lng = -54.0908
-- (un punto sobre el Paraná, en la frontera con Brasil) en vez de -54.61.
--
-- La ciudad todavía está en pre_launch, así que el error nunca llegó a un
-- cliente. Pero el día que se apague ese flag, con service_radius_km = 15,
-- NINGUNA dirección de Eldorado habría podido pedir: validate_delivery_distance
-- mide contra cities.center_*, el mapa del checkout abre en ese punto, y el
-- viewbox que se le pasa a Nominatim (±0.3 de lng) ni siquiera cubre la ciudad.
-- Los 3 comercios reales de El Dorado quedaban a 50-52 km de su propio centro.
--
-- El centro nuevo es la MEDIANA de las coordenadas de 428 comercios reales de
-- Eldorado relevados de Google Maps. Se eligió la mediana y no el promedio
-- porque Eldorado se estira ~13 km sobre la Ruta 12 y el promedio lo corren
-- los extremos. Con radio 15 km ese centro cubre 427 de los 428 (99.8%).

UPDATE public.cities
   SET center_lat = -26.4081,
       center_lng = -54.6124
 WHERE slug = 'el-dorado';

-- businesses.city es un texto NOT NULL DEFAULT 'Oberá' que ningún camino de
-- alta setea, así que los comercios de El Dorado decían "Oberá" en el título
-- de su página, en el OG al compartir y en la pantalla de retiro del rider.
-- Lo sincronizamos con la ciudad real. (El default sigue mal para las altas
-- nuevas; eso se corrige aparte, en el formulario de alta.)
UPDATE public.businesses b
   SET city = c.name
  FROM public.cities c
 WHERE c.id = b.city_id
   AND b.city IS DISTINCT FROM c.name;
