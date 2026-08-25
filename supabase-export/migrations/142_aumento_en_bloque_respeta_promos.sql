-- Arregla una regresión que introdujo la migración 136 (precio anterior).
--
-- 136 le puso a products el CHECK
--   compare_at_price IS NULL OR compare_at_price > price
-- y business_bulk_update_prices sube `price` pero NUNCA tocaba
-- `compare_at_price`. Con un solo producto en promo, el aumento pasaba el precio
-- por encima del "antes" y violaba el CHECK. Y como todo es un único UPDATE
-- adentro de una función, la excepción aborta TODO: no se actualizaba ni un
-- precio, y al comercio le llegaba el error crudo de Postgres.
--
-- No es un caso raro. Con la inflación, subir todos los precios es algo que el
-- comercio hace TODOS LOS MESES, y desde 136 también carga promos. O sea que la
-- primera promo que alguien cargara le rompía el aumento del mes siguiente.
--
-- Verificado sobre datos reales antes de escribir el arreglo: sin promo el
-- aumento funciona; con un producto en promo revienta con
-- 'violates check constraint "products_compare_at_price_mayor"'.
--
-- EL ARREGLO: el "antes" se mueve con el mismo porcentaje que el precio, así la
-- promo mantiene su descuento. Si subís todo 30%, un producto que estaba
-- 10.000 → 8.000 pasa a 13.000 → 10.400 y sigue diciendo −20%. Verificado:
-- exactamente esos números, y el descuento se mantuvo en 20%.
--
-- El GREATEST(nuevo + 1, ...) es la red por el redondeo: garantiza que el
-- "antes" quede siempre por encima del precio aunque los dos redondeos caigan
-- para el mismo lado.
--
-- DE PASO: el chequeo de dueño ahora acepta también al admin de Piki. Desde que
-- el admin puede entrar al panel de cualquier comercio para cargarle la carta
-- (commit 466ad52), ésta era la única acción del menú que le rebotaba — y es
-- justamente la que necesita para ayudar a los 12 comercios que no pueden
-- vender.
CREATE OR REPLACE FUNCTION public.business_bulk_update_prices(
  p_business_id uuid,
  p_category_id uuid DEFAULT NULL::uuid,
  p_percent numeric DEFAULT 0,
  p_round_to numeric DEFAULT 1
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_owner uuid;
  v_round numeric := COALESCE(p_round_to, 1);
  v_n integer;
BEGIN
  IF p_percent IS NULL OR p_percent < -90 OR p_percent > 200 THEN
    RAISE EXCEPTION 'El porcentaje tiene que estar entre -90 y 200.';
  END IF;
  IF v_round NOT IN (1, 10, 50, 100) THEN
    RAISE EXCEPTION 'Redondeo no permitido.';
  END IF;

  SELECT owner_id INTO v_owner FROM businesses WHERE id = p_business_id;
  IF v_owner IS NULL OR (v_owner IS DISTINCT FROM auth.uid() AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  WITH crudos AS (
    SELECT p.id,
           p.price * (1 + p_percent / 100.0) AS crudo,
           p.compare_at_price
    FROM products p
    WHERE p.business_id = p_business_id
      AND (p_category_id IS NULL OR p.product_category_id = p_category_id)
  ),
  nuevos AS (
    SELECT id,
           compare_at_price,
           CASE
             WHEN crudo >= v_round * 2 THEN round(crudo / v_round) * v_round
             ELSE GREATEST(1, round(crudo))
           END AS nuevo
    FROM crudos
  ),
  tocados AS (
    UPDATE products t
    SET price = n.nuevo,
        compare_at_price = CASE
          WHEN n.compare_at_price IS NULL THEN NULL
          ELSE GREATEST(
                 n.nuevo + 1,
                 round(n.compare_at_price * (1 + p_percent / 100.0))
               )
        END,
        updated_at = now()
    FROM nuevos n
    WHERE t.id = n.id
    RETURNING 1
  )
  SELECT count(*) INTO v_n FROM tocados;

  RETURN v_n;
END $function$;
