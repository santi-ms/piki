-- Crear un grupo de opciones YA CON sus opciones adentro, de una.
--
-- EL PROBLEMA QUE RESUELVE
--
-- Hasta acá, para agregarle "Tamaño" a una pizza a mitad de carga había que:
-- guardar la pizza, cerrar el modal, bajar hasta "Grupos de opciones", crear
-- el grupo, cargarle chica y grande, volver a abrir la pizza y asignárselo.
-- Siete pasos para algo que se te ocurre en el medio.
--
-- Dejar crear el grupo desde el producto es la mejora obvia, pero hacerlo con
-- dos llamadas —crear el grupo, después cargarle las opciones— abre un agujero
-- peor que la molestia: si la segunda falla, queda un grupo VACÍO.
--
-- Y un grupo vacío asignado como obligatorio deja el producto IMPOSIBLE DE
-- PEDIR. El modal del cliente (product-options-modal.tsx) calcula
--
--     missing = grupos donde (lo elegido) < (el mínimo)
--     canAdd  = missing.length === 0
--
-- En un grupo sin opciones "lo elegido" siempre es 0, así que con mínimo 1 el
-- botón "Agregar" queda apagado para siempre. El cliente ve un botón gris sin
-- explicación y el comercio ve que ese producto no vende. Nadie se entera.
--
-- Acá o quedan el grupo y sus opciones, o no queda nada.
--
-- NOTA: no alcanza con esta función. El camino más probable a un grupo vacío
-- no es crearlo vacío sino PAUSAR sus opciones —queries.ts filtra por
-- is_available—, y eso ningún constraint lo puede impedir. Por eso además el
-- cliente deja de bloquearse con grupos sin opciones y el aviso se le muestra
-- al comercio, en el editor de la carta, que es donde puede arreglarlo.

CREATE OR REPLACE FUNCTION public.crear_grupo_de_opciones(p_business_id uuid, p_nombre text, p_opciones jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_group_id uuid;
  v_orden integer;
  v_n integer;
BEGIN
  IF coalesce(btrim(p_nombre), '') = '' THEN
    RAISE EXCEPTION 'Ponele un nombre al grupo.';
  END IF;

  -- El dueño del comercio, o el admin de Piki (que carga cartas por ellos).
  IF NOT public.is_admin() AND NOT EXISTS (
    SELECT 1 FROM businesses WHERE id = p_business_id AND owner_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'No autorizado.' USING ERRCODE = '42501';
  END IF;

  -- Un grupo sin opciones es justamente lo que esta función existe para
  -- impedir. Se rechaza acá y no en el cliente: la regla tiene que valer
  -- aunque mañana la llame otra pantalla.
  IF p_opciones IS NULL OR jsonb_array_length(p_opciones) = 0 THEN
    RAISE EXCEPTION 'Un grupo necesita al menos una opción.';
  END IF;

  SELECT coalesce(max(display_order), 0) + 1 INTO v_orden
  FROM product_option_groups WHERE business_id = p_business_id;

  INSERT INTO product_option_groups (business_id, name, display_order)
  VALUES (p_business_id, btrim(p_nombre), v_orden)
  RETURNING id INTO v_group_id;

  -- row_number sobre las que pasan el filtro, no la posición original: si el
  -- comercio deja un renglón vacío en el medio, los órdenes tienen que quedar
  -- contiguos igual.
  INSERT INTO product_options (group_id, name, price_delta, display_order)
  SELECT
    v_group_id,
    nombre,
    delta,
    (row_number() OVER (ORDER BY ord) - 1)::int
  FROM (
    SELECT btrim(o->>'name') AS nombre,
           coalesce((o->>'price_delta')::numeric, 0) AS delta,
           ord
    FROM jsonb_array_elements(p_opciones) WITH ORDINALITY t(o, ord)
    -- Las vacías se descartan: el formulario arranca con varios renglones y
    -- el comercio llena los que necesita.
    WHERE coalesce(btrim(o->>'name'), '') <> ''
  ) limpias;

  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n = 0 THEN
    RAISE EXCEPTION 'Ninguna de las opciones tenía nombre.';
  END IF;

  RETURN v_group_id;
END;
$function$;

-- Postgres le da EXECUTE a PUBLIC por defecto, y en SECURITY DEFINER eso
-- significa que cualquiera sin sesión la puede llamar corriendo con permisos
-- de dueño.
REVOKE ALL ON FUNCTION public.crear_grupo_de_opciones(uuid, text, jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.crear_grupo_de_opciones(uuid, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.crear_grupo_de_opciones(uuid, text, jsonb) TO authenticated, service_role;
