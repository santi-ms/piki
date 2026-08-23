-- Qué productos vende más un comercio, para la pantalla de Ingresos.
--
-- Agrupa por NOMBRE del producto, no por id, a propósito: si el comercio
-- borra "Milanesa napolitana" y la vuelve a cargar (que es lo que hacen
-- cuando quieren cambiarle el precio o la foto), el id cambia y el histórico
-- se partiría en dos filas de la misma cosa. order_items ya guarda el nombre
-- congelado al momento del pedido, así que el dato está aunque el producto ya
-- no exista.
--
-- Va en la base y no en el front por el egress: agregar acá devuelve 20 filas
-- en vez de traerse todos los ítems del mes para sumarlos en JavaScript.
--
-- Sólo pedidos entregados. Un pedido rechazado o cancelado no es una venta, y
-- contarlo le haría creer al comercio que un producto se mueve más de lo que
-- se mueve.
CREATE OR REPLACE FUNCTION public.business_top_products(
  p_business_id uuid,
  p_days integer DEFAULT 30
)
RETURNS TABLE(product_name text, units bigint, revenue numeric)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT oi.product_name,
         sum(oi.quantity)::bigint AS units,
         sum(oi.subtotal)         AS revenue
  FROM order_items oi
  JOIN orders o ON o.id = oi.order_id
  WHERE o.business_id = p_business_id
    AND o.status = 'delivered'
    AND o.delivered_at >= now() - make_interval(days => greatest(1, p_days))
  GROUP BY oi.product_name
  ORDER BY units DESC, revenue DESC
  LIMIT 20;
$function$;

-- Nadie la llama desde el navegador: la usa el servidor con la service role,
-- después de que getMyBusinessBySlug ya comprobó que el comercio es de quien
-- pregunta. Sin esto, cualquier usuario logueado podría leer las ventas de
-- cualquier comercio pasando un uuid — Postgres le da EXECUTE a PUBLIC por
-- defecto.
REVOKE ALL ON FUNCTION public.business_top_products(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.business_top_products(uuid, integer) FROM anon, authenticated;
