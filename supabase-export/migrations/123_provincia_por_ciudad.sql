-- Cada ciudad guarda su provincia.
--
-- Estaba escrita "Misiones" fija en el código, de cuando Piki operaba en una
-- sola provincia. Con Goya y Paso de los Libres —que son de Corrientes— el
-- menú lateral les iba a decir "Goya, Misiones" a los correntinos, y la
-- portada pública lo mismo apenas se lance alguna de las dos.

ALTER TABLE public.cities
  ADD COLUMN IF NOT EXISTS province text NOT NULL DEFAULT 'Misiones';

COMMENT ON COLUMN public.cities.province IS
  'Provincia de la ciudad. Se muestra al lado del nombre; el default sirve para Misiones, que es de donde salieron casi todas.';

UPDATE public.cities SET province = 'Corrientes'
WHERE slug IN ('goya', 'paso-de-los-libres');
