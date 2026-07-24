-- Helper para create_order (Fase 3): dado un producto y las opciones elegidas,
-- valida del lado seguro y devuelve el delta de precio + un snapshot para
-- guardar en el pedido. Valida: (1) cada opción elegida es una opción
-- DISPONIBLE de un grupo asignado a ese producto (mismo comercio); (2) el
-- min/max de cada grupo asignado. Sin opciones → delta 0, snapshot vacío
-- (backward-compatible con pedidos sin opciones).
CREATE OR REPLACE FUNCTION public.compute_order_item_options(
  p_product_id uuid,
  p_business_id uuid,
  p_option_ids jsonb
) RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_ids uuid[];
  v_n int;
  v_valid int;
  v_delta numeric := 0;
  v_snapshot jsonb := '[]'::jsonb;
  v_grp record;
  v_cnt int;
BEGIN
  IF p_option_ids IS NULL OR jsonb_typeof(p_option_ids) <> 'array' THEN
    v_ids := ARRAY[]::uuid[];
  ELSE
    SELECT COALESCE(array_agg(DISTINCT e::uuid), ARRAY[]::uuid[])
      INTO v_ids FROM jsonb_array_elements_text(p_option_ids) AS e;
  END IF;
  v_n := COALESCE(array_length(v_ids, 1), 0);

  -- (1) Todas las opciones elegidas tienen que ser opciones disponibles de un
  -- grupo asignado a este producto y del mismo comercio.
  IF v_n > 0 THEN
    SELECT count(*) INTO v_valid
    FROM product_options o
    JOIN product_option_groups g ON g.id = o.group_id
    JOIN product_option_group_links l ON l.group_id = g.id AND l.product_id = p_product_id
    WHERE o.id = ANY(v_ids)
      AND o.is_available
      AND g.business_id = p_business_id;
    IF v_valid <> v_n THEN
      RAISE EXCEPTION 'Hay una opción inválida o no disponible en el pedido.';
    END IF;
  END IF;

  -- (2) min/max por cada grupo asignado al producto.
  FOR v_grp IN
    SELECT g.id, g.name, l.min_select, l.max_select
    FROM product_option_group_links l
    JOIN product_option_groups g ON g.id = l.group_id
    WHERE l.product_id = p_product_id
  LOOP
    SELECT count(*) INTO v_cnt
    FROM product_options o
    WHERE o.group_id = v_grp.id AND o.id = ANY(v_ids);
    IF v_cnt < v_grp.min_select THEN
      RAISE EXCEPTION 'Elegí al menos % opción(es) en "%".', v_grp.min_select, v_grp.name;
    END IF;
    IF v_cnt > v_grp.max_select THEN
      RAISE EXCEPTION 'Elegiste demasiadas opciones en "%".', v_grp.name;
    END IF;
  END LOOP;

  -- (3) delta de precio + snapshot.
  IF v_n > 0 THEN
    SELECT
      COALESCE(sum(o.price_delta), 0),
      COALESCE(jsonb_agg(jsonb_build_object(
        'option_id', o.id, 'name', o.name, 'group', g.name, 'price_delta', o.price_delta
      ) ORDER BY g.display_order, o.display_order), '[]'::jsonb)
    INTO v_delta, v_snapshot
    FROM product_options o
    JOIN product_option_groups g ON g.id = o.group_id
    WHERE o.id = ANY(v_ids);
  END IF;

  RETURN jsonb_build_object('delta', v_delta, 'snapshot', v_snapshot);
END;
$function$;
