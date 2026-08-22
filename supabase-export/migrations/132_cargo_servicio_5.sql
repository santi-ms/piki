-- El cargo de servicio que paga el cliente baja del 10% al 5%.
--
-- Tiene que moverse junto con MP_SERVICE_FEE_RATE en src/lib/utils.ts: el
-- front calcula lo que MUESTRA y create_order calcula lo que COBRA en los
-- pedidos en efectivo. Si se cambia uno solo, el checkout anuncia un total y
-- el servidor cobra otro. Los dos se bajaron el 22/08/2026.
--
-- No confundir con la comisión del comercio, que sigue en 10% y no se toca:
-- son dos números distintos que hoy valían lo mismo.
--
-- Por qué un reemplazo de texto y no un CREATE OR REPLACE completo:
-- create_order tiene 220 líneas y es la función que mueve la plata de cada
-- pedido. Copiarla entera para cambiar un literal es la forma más probable de
-- introducir una diferencia sin querer. Esto toma la definición viva, cambia
-- exactamente una subcadena y la vuelve a crear; si esa subcadena no está
-- donde se espera, ABORTA en vez de aplicar algo a medias.
--
-- Verificado antes de escribir esto: `round(v_subtotal * 0.10)` aparece una
-- sola vez en toda la base — ninguna otra función ni vista multiplica por
-- 0.10.
DO $mig$
DECLARE
  v_firma constant text :=
    'public.create_order(uuid,jsonb,payment_method,uuid,jsonb,text,numeric,timestamp with time zone,text)';
  d_viejo text;
  d_nuevo text;
BEGIN
  SELECT pg_get_functiondef(v_firma::regprocedure) INTO d_viejo;

  d_nuevo := replace(
    d_viejo,
    'v_cash_service_fee := round(v_subtotal * 0.10);',
    'v_cash_service_fee := round(v_subtotal * 0.05);'
  );

  IF d_nuevo = d_viejo THEN
    RAISE EXCEPTION
      'create_order no contiene el cargo de servicio al 10%%. Revisar a mano: '
      'puede que ya se haya bajado, o que la línea haya cambiado de forma.';
  END IF;

  EXECUTE d_nuevo;
END
$mig$;
