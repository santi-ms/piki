-- Aumento de precios por porcentaje, para todo el menú o una categoría.
--
-- Hasta ahora los precios se cambiaban de a uno. Con los aumentos mensuales
-- que hay, un comercio de 120 productos se pasaba media hora tocando pantalla
-- todos los meses — y una farmacia o un súper tienen bastante más que eso.
--
-- Va como función y no como 120 updates desde el server action por dos
-- razones: es un solo viaje a la base en vez de 120, y es atómico. Si a mitad
-- de camino se corta la conexión, el comercio no queda con medio catálogo
-- aumentado y la otra mitad al precio viejo, que es imposible de auditar
-- después.
CREATE OR REPLACE FUNCTION public.business_bulk_update_prices(
  p_business_id uuid,
  p_category_id uuid DEFAULT NULL,
  p_percent numeric DEFAULT 0,
  p_round_to numeric DEFAULT 1
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $fn$
DECLARE
  v_owner uuid;
  v_round numeric := COALESCE(p_round_to, 1);
  v_n integer;
BEGIN
  -- El tope de arriba no es por desconfianza sino por dedo: escribir 800 en
  -- vez de 8 multiplica el catálogo por nueve y el comercio se entera cuando
  -- le entra un pedido de $90.000. El de abajo evita dejar todo en cero.
  IF p_percent IS NULL OR p_percent < -90 OR p_percent > 200 THEN
    RAISE EXCEPTION 'El porcentaje tiene que estar entre -90 y 200.';
  END IF;
  IF v_round NOT IN (1, 10, 50, 100) THEN
    RAISE EXCEPTION 'Redondeo no permitido.';
  END IF;

  -- SECURITY DEFINER saltea RLS, así que la pertenencia se chequea a mano:
  -- sin esto, cualquiera con sesión podría aumentarle los precios a otro.
  SELECT owner_id INTO v_owner FROM businesses WHERE id = p_business_id;
  IF v_owner IS NULL OR v_owner IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  WITH crudos AS (
    SELECT p.id, p.price * (1 + p_percent / 100.0) AS crudo
    FROM products p
    WHERE p.business_id = p_business_id
      AND (p_category_id IS NULL OR p.product_category_id = p_category_id)
  ),
  nuevos AS (
    -- El redondeo se aplica sólo si el precio es al menos el doble del
    -- escalón. Si no, distorsiona más de lo que ordena: un producto de $60
    -- redondeado a $50 quedaba en $50 —bajaba, con un aumento del 8%— y a
    -- $100 saltaba a $100. Peor todavía, uno de $15 daba 0 y terminaba en el
    -- escalón entero. Son casos que se esconden en el medio de una lista de
    -- 150 productos que nadie revisa entera.
    SELECT id,
           CASE
             WHEN crudo >= v_round * 2 THEN round(crudo / v_round) * v_round
             ELSE GREATEST(1, round(crudo))
           END AS nuevo
    FROM crudos
  ),
  tocados AS (
    UPDATE products t
    SET price = n.nuevo, updated_at = now()
    FROM nuevos n
    WHERE t.id = n.id
    RETURNING 1
  )
  SELECT count(*) INTO v_n FROM tocados;

  RETURN v_n;
END $fn$;

GRANT EXECUTE ON FUNCTION public.business_bulk_update_prices(uuid, uuid, numeric, numeric)
  TO authenticated, service_role;
