-- Cierra las funciones que quedaron ejecutables por cualquiera sin sesión.
--
-- Toda función en el esquema public queda expuesta como /rest/v1/rpc/<nombre>
-- y alcanza con la clave anon —que está en el navegador— para llamarla. Estas
-- son SECURITY DEFINER y no chequean nada adentro, así que el permiso de
-- EXECUTE era lo único que las separaba de internet.
--
-- OJO CON `PUBLIC`: en Postgres toda función nace con EXECUTE para PUBLIC, y
-- anon/authenticated lo heredan de ahí. Revocarles a ellos sin revocarle a
-- PUBLIC no cambia nada — la primera versión de esta migración hizo justo eso
-- y al verificar los permisos seguían abiertos.
--
-- Los cron siguen andando: los cinco jobs corren como `postgres`, que es el
-- dueño y conserva EXECUTE aunque se revoque el resto. A service_role se le
-- devuelve explícitamente porque es con la que corre el servidor.

-- 1. GRAVE — trigger_ruleta_viernes leía el secreto del cron de la base y se
-- lo mandaba ella misma al endpoint. El atacante no necesitaba conocerlo: la
-- base se lo entregaba. Con eso se le podía disparar un push a todos los
-- usuarios, cualquier día y las veces que quisiera. El endpoint no verifica el
-- día a propósito, confiando en que sólo pg_cron lo llama — suposición que
-- esto rompía. Su hermano trigger_stale_orders_sweep ya estaba cerrado.
REVOKE EXECUTE ON FUNCTION public.trigger_ruleta_viernes() FROM PUBLIC, anon, authenticated;

-- 2. reset_temporarily_closed ponía temporarily_closed = false en TODOS los
-- comercios de una. Cualquiera podía reabrir a los que habían cerrado por el
-- día y dejarlos recibiendo pedidos que no podían preparar.
REVOKE EXECUTE ON FUNCTION public.reset_temporarily_closed() FROM PUBLIC, anon, authenticated;

-- 3. Tareas de cron idempotentes. El daño es bajo —el efecto es correr la
-- tarea antes de tiempo— pero no hay ninguna razón para que estén abiertas.
REVOKE EXECUTE ON FUNCTION public.cancel_stale_pending_orders() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.mark_stale_riders_offline() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recompute_businesses_open_state() FROM PUBLIC, anon, authenticated;

-- 4. phone_is_taken respondía sí/no sin sesión, así que se podía recorrer la
-- numeración de la zona y armar la lista de quién tiene cuenta en Piki —
-- material para phishing dirigido. La usa el registro, donde el usuario
-- todavía no tiene sesión, así que en vez de dejarla abierta el alta pasa a
-- llamarla con la clave de servicio desde el servidor (ver signupAction). Ahí
-- ya está detrás del límite de 5 registros por IP cada 10 minutos; llamándola
-- directo por RPC no había límite ninguno.
REVOKE EXECUTE ON FUNCTION public.phone_is_taken(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.phone_is_taken(text) TO service_role;

-- 5. Única SECURITY DEFINER sin search_path fijo. Sin eso, quien pueda crear
-- objetos en un esquema que caiga antes en el search_path del que llama puede
-- suplantar una función que ésta use y correr código con los privilegios del
-- dueño. Acá el riesgo concreto es bajo, pero es gratis cerrarlo y lo deja
-- parejo con las otras 57.
ALTER FUNCTION public.wheel_prizes(wheel_kind) SET search_path TO 'public';

GRANT EXECUTE ON FUNCTION public.trigger_ruleta_viernes() TO service_role;
GRANT EXECUTE ON FUNCTION public.reset_temporarily_closed() TO service_role;
GRANT EXECUTE ON FUNCTION public.cancel_stale_pending_orders() TO service_role;
GRANT EXECUTE ON FUNCTION public.mark_stale_riders_offline() TO service_role;
GRANT EXECUTE ON FUNCTION public.recompute_businesses_open_state() TO service_role;
