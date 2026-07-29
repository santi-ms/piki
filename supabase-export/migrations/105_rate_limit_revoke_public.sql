-- Cierra el EXECUTE público sobre check_rate_limit.
--
-- Va DESPUÉS del deploy de src/lib/rate-limit.ts pasándose a getAdminClient()
-- (commit 438ea7c). Antes de ese deploy el helper llamaba la RPC con el cliente
-- de sesión: revocar el grant habría hecho fallar la llamada, y rateLimit falla
-- CERRADO en producción, así que nadie habría podido loguearse, registrarse ni
-- confirmar un pedido.
--
-- Con los límites ya fijos del lado del servidor (migración 102) esto no agrega
-- control nuevo, saca superficie: deja de existir una función SECURITY DEFINER
-- que escribe en rate_limits y que cualquiera con la anon key puede invocar.

REVOKE EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer)
  FROM anon, authenticated, public;

GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer)
  TO service_role;
