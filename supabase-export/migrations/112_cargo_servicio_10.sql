-- 112: el cargo de servicio al cliente pasa de 8% a 10%.
--
-- El cargo vive en DOS lugares que tienen que moverse juntos:
--   · create_order, para los pedidos en efectivo (el cargo entra dentro de
--     orders.total y además queda en cash_service_fee);
--   · MP_SERVICE_FEE_RATE en src/lib/utils.ts, para Mercado Pago (ahí el cargo
--     queda AFUERA de orders.total y se suma al mostrar y al cobrar).
-- Si se cambia uno solo, el checkout muestra un total y el servidor cobra otro.
--
-- Se reemplaza sobre la propia definición de la función en vez de reescribirla:
-- son 10.000 caracteres y transcribirlos a mano es pedir un error de una letra.
-- El chequeo previo aborta si el texto esperado no está.
--
-- CREATE OR REPLACE conserva los permisos y el SECURITY DEFINER; verificado
-- después de aplicar.

do $$
declare
  v_def text;
begin
  select pg_get_functiondef(p.oid) into v_def
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname = 'create_order';

  if v_def is null then
    raise exception 'no se encontró create_order';
  end if;
  if position('round(v_subtotal * 0.08)' in v_def) = 0 then
    raise exception 'no se encontró el cálculo del cargo de servicio al 8 por ciento';
  end if;

  v_def := replace(v_def,
                   'round(v_subtotal * 0.08)',
                   'round(v_subtotal * 0.10)');
  execute v_def;
end $$;
