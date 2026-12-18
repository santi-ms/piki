-- El dueño de una flota se puede dejar enlazado ANTES de que exista su
-- cuenta: se guarda su email y, la primera vez que entra a /flota con una
-- cuenta cuyo email verificado coincide, owner_user_id se completa solo.
--
-- Existe porque el dueño de DKD pasó su Gmail por WhatsApp antes de
-- registrarse: sin esto había que esperar a que creara la cuenta y enlazar a
-- mano, con un ida y vuelta de por medio. El email se compara contra el que
-- verificó Supabase Auth (Google OAuth o confirmación por mail), así que
-- nadie puede reclamar una flota sin ser dueño de esa casilla.

ALTER TABLE public.fleets ADD COLUMN owner_email text;

COMMENT ON COLUMN public.fleets.owner_email IS
  'Email del dueño, en minúsculas, para enlazar su cuenta apenas se registre: /flota completa owner_user_id solo cuando entra alguien con ese email verificado. Solo lo lee el servidor (service role).';

-- El email del dueño no es dato público. La lectura pública de fleets existe
-- para que el alta de rider liste las empresas — se acota a las columnas de
-- catálogo con permisos por columna, así owner_email e incluso owner_user_id
-- quedan fuera del alcance de la API pública. El panel /flota lee con la
-- clave de servicio, que no pasa por estos permisos.
REVOKE SELECT ON public.fleets FROM anon, authenticated;
GRANT SELECT (id, slug, name, city_id, active, created_at)
  ON public.fleets TO anon, authenticated;

-- En producción acá va el mail real del dueño; en el repo queda uno de ejemplo.
UPDATE public.fleets SET owner_email = 'duenio@example.com' WHERE slug = 'dkd';
