-- Guardar las opciones de un producto deja de poder dejarlo a medio camino.
--
-- Antes, el editor de la carta guardaba los grupos de opciones (tamaños,
-- guarniciones, agregados) con DOS llamadas desde el cliente:
--
--   1. DELETE de todos los links del producto
--   2. INSERT de los links nuevos
--
-- Si la segunda fallaba —se cortó la señal en el celular del comercio, venció
-- el token, se cerró la app a mitad— el producto quedaba SIN NINGÚN grupo. Y
-- eso no es un problema cosmético: una pizza sin el grupo "Tamaño" se puede
-- pedir sin elegir tamaño, y al comercio le entra un pedido que no sabe cómo
-- preparar. El agujero se cerraba solo si el comercio volvía a entrar al
-- producto y guardaba de nuevo, cosa que sólo pasa si se da cuenta.
--
-- Ahora las dos operaciones viven adentro de una función: o quedan las dos, o
-- no queda ninguna. El producto nunca se ve sin opciones.
--
-- DE PASO se tapan dos cosas que el guardado por partes no controlaba:
--
--   * Los grupos tienen que ser del MISMO comercio. Sin ese filtro, un id de
--     otro local entraba igual y el producto mostraba opciones ajenas.
--   * min_select y max_select se acotan (min >= 0, max >= 1). Un max_select 0
--     dejaba un grupo obligatorio que no permitía elegir nada: producto
--     imposible de pedir.
--
-- El chequeo de dueño acepta también al admin de Piki, que carga cartas por los
-- comercios desde el commit 466ad52.
--
-- NOTA: esta función ya estaba aplicada en la base. Este archivo la deja
-- escrita en el repo, que es donde tiene que estar el registro del esquema.
-- El texto es idéntico al que devuelve pg_get_functiondef en producción, así
-- que volver a correrla no cambia nada.

CREATE OR REPLACE FUNCTION public.set_product_option_groups(p_product_id uuid, p_links jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_business uuid;
  v_n integer := 0;
BEGIN
  SELECT business_id INTO v_business FROM products WHERE id = p_product_id;
  IF v_business IS NULL THEN
    RAISE EXCEPTION 'Ese producto no existe.';
  END IF;

  -- El dueño del comercio, o el admin de Piki (que carga cartas por ellos).
  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM businesses WHERE id = v_business AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  DELETE FROM product_option_group_links WHERE product_id = p_product_id;

  IF p_links IS NOT NULL AND jsonb_array_length(p_links) > 0 THEN
    -- Los grupos tienen que ser del MISMO comercio: sin este filtro, un id de
    -- otro local entraba y el producto mostraba opciones ajenas.
    INSERT INTO product_option_group_links
      (product_id, group_id, min_select, max_select, display_order)
    SELECT
      p_product_id,
      (l->>'group_id')::uuid,
      GREATEST(0, COALESCE((l->>'min_select')::int, 0)),
      GREATEST(1, COALESCE((l->>'max_select')::int, 1)),
      (ord - 1)::int
    FROM jsonb_array_elements(p_links) WITH ORDINALITY t(l, ord)
    WHERE EXISTS (
      SELECT 1 FROM product_option_groups g
      WHERE g.id = (l->>'group_id')::uuid AND g.business_id = v_business
    );
    GET DIAGNOSTICS v_n = ROW_COUNT;
  END IF;

  RETURN v_n;
END;
$function$;

-- Postgres le da EXECUTE a PUBLIC por defecto. En una función SECURITY DEFINER
-- eso significaría que cualquiera sin sesión la puede llamar, y adentro corre
-- con permisos de dueño. Se saca y se da sólo a quien la usa.
REVOKE ALL ON FUNCTION public.set_product_option_groups(uuid, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_product_option_groups(uuid, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_product_option_groups(uuid, jsonb) TO authenticated, service_role;
