-- Los rubros del inicio pasan a ser:
--   Restaurantes / Cafe & Deli / Farmacia / Otros
--
-- "Comida" juntaba 16 comercios que nadie busca igual: una pizzería a las 21 y
-- una cafetería a las 10 de la mañana. Se parte en dos.
--
-- Aplicado en producción el 24/08/2026 en dos pasos
-- (rubros_restaurantes_y_cafe_deli + rubros_usar_display_order_existente).
-- Acá van juntos y ya corregidos: el primer paso agregó una columna sort_order
-- sin ver que categories YA tenía display_order y que getCategories ya ordenaba
-- por ella. El segundo la borró. Si alguien reconstruye la base desde estos
-- archivos, no tiene por qué repetir el rodeo.

-- ── El nombre, no el slug ────────────────────────────────────────────────
-- 'comida' NO se toca aunque el rubro se llame Restaurantes: está escrito a
-- mano en la landing (Categories), en los textos de SEO de layout.tsx y en el
-- alta de comercios, y hay links viejos con ?cat=comida dando vueltas. Lo que
-- el cliente ve es el nombre; el slug es plomería.
UPDATE public.categories SET name = 'Restaurantes' WHERE slug = 'comida';

INSERT INTO public.categories (slug, name)
VALUES ('cafe-deli', 'Cafe & Deli')
ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- ── El orden lo decide el dueño, no la cantidad de locales ───────────────
-- El mosaico del inicio se ordenaba en el cliente por cuántos comercios tenía
-- cada rubro, así que la tarjeta grande cambiaba sola cada vez que entraba o
-- salía un local. Ahora manda display_order y el front sólo filtra.
--
-- 'Otros' va último a propósito: es el cajón de sastre, y arriba compite con
-- rubros que sí dicen qué venden.
UPDATE public.categories SET display_order = CASE slug
  WHEN 'comida'       THEN 1
  WHEN 'cafe-deli'    THEN 2
  WHEN 'farmacia'     THEN 3
  WHEN 'super'        THEN 4
  WHEN 'bebidas'      THEN 5
  WHEN 'mascotas'     THEN 6
  WHEN 'floreria'     THEN 7
  WHEN 'regalos'      THEN 8
  WHEN 'indumentaria' THEN 9
  WHEN 'otros'        THEN 99
  ELSE display_order
END;

-- ── Quiénes se mudan ─────────────────────────────────────────────────────
-- La regla la dio el dueño: en Restaurantes va TODO lo que sea comida, menos
-- las cafeterías.
--
-- O sea que Cafe & Deli es merienda, no almuerzo: café, pastelería, churros.
-- Un lugar de viandas o un almacén de comidas es comida y va a Restaurantes,
-- aunque no sea un restaurante con mesas — el que busca qué comer tiene que
-- encontrarlo ahí.
--
-- (En la primera pasada mandé a Cafe & Deli también San Telmo Almacén de
-- Comidas, Vida Comidas Saludables y Buena comida resuelta. Estaba mal y se
-- corrigió el mismo día; acá ya va la lista buena.)
--
-- Se filtra por nombre y no por id para que el archivo se lea; y con
-- category_id de 'comida' en el WHERE para que, si esto se corriera dos veces
-- o sobre una base donde alguno ya se movió a mano, no arrastre un comercio
-- que el dueño reclasificó después.
UPDATE public.businesses SET category_id = (
  SELECT id FROM public.categories WHERE slug = 'cafe-deli'
)
WHERE category_id = (SELECT id FROM public.categories WHERE slug = 'comida')
  AND name IN (
    'Local cafetería',
    'Dolce Pastelería',
    '+Que Churros',
    -- El nombre no lo dice: lo confirmó el dueño de Piki, que los conoce.
    'Jireh el arte del sabor'
  );
