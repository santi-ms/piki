-- Registra un GRANT que ya está aplicado en producción desde el 27/7, pero
-- que nunca quedó escrito en una migración. Sin él, una base reconstruida
-- desde cero repite la caída que provocó: /inicio dejaba de cargar para
-- todos, logueados y anónimos por igual.
--
-- Por qué pasa: el SELECT sobre businesses NO está otorgado a nivel tabla
-- sino columna por columna — anon y authenticated leen las públicas, y
-- quedan afuera a propósito las sensibles (mp_access_token,
-- mp_refresh_token, mp_token_expires_at, cuit, dni_responsable_url).
--
-- La consecuencia poco obvia es que una columna nueva NO hereda ese
-- permiso. La migración 94 agregó admin_paused, el home empezó a pedirla en
-- su consulta, y Postgres rechazaba la consulta ENTERA con 42501
-- ("permission denied for table businesses") — no la columna sola.
--
-- Al agregar cualquier columna pública a businesses hay que acordarse de
-- este GRANT. Si la columna es sensible, justamente NO se otorga.

GRANT SELECT (admin_paused) ON public.businesses TO anon, authenticated;
