-- "Lo más pedido" del home: los productos que más se vendieron en la ciudad.
--
-- Vende platos en vez de locales — el antojo es concreto ("chipa $3.200") y
-- no abstracto ("cafetería"). La fila del home sale de acá.
--
-- SECURITY DEFINER porque agrega sobre orders/order_items, que tienen RLS de
-- "cada uno ve lo suyo": con el rol anon la suma daría siempre cero. Devuelve
-- solo agregados del catálogo público (producto, precio, total vendido) — ni
-- clientes, ni direcciones, ni montos de pedidos.
--
-- Solo productos que se pueden pedir: comercio activo que puede cobrar y no
-- está pausado, producto disponible. Manda la popularidad real (unidades
-- vendidas), no quién está abierto en este momento: priorizar abiertos hacía
-- que un comercio con un solo pedido copara la fila a la hora en que los
-- populares están cerrados. El cerrado se muestra atenuado, no escondido.
--
-- Tope de 2 productos por comercio. Sin él, el que más vende copa la fila
-- entera (al aplicarla, 7 de 8 lugares eran del mismo local): la sección es
-- una vidriera de la ciudad, no del comercio líder.

CREATE OR REPLACE FUNCTION public.top_products(p_city_slug text, p_limit int DEFAULT 8)
RETURNS TABLE (
  product_id uuid,
  name text,
  price numeric,
  image_url text,
  business_slug text,
  business_name text,
  business_open boolean,
  unidades bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  WITH ventas AS (
    SELECT p.id AS product_id,
           p.name,
           p.price,
           -- La miniatura cuando existe: el home la muestra a ~144px y la
           -- original mide 1280 — esos bytes salen del egress de Supabase.
           COALESCE(p.image_thumb_url, p.image_url) AS image_url,
           b.slug AS business_slug,
           b.name AS business_name,
           b.is_open_now AS business_open,
           sum(oi.quantity)::bigint AS unidades
    FROM order_items oi
    JOIN orders o     ON o.id = oi.order_id
    JOIN products p   ON p.id = oi.product_id
    JOIN businesses b ON b.id = p.business_id
    JOIN cities ci    ON ci.id = b.city_id
    WHERE o.status <> 'cancelled'
      AND ci.slug = p_city_slug
      AND b.status = 'active'
      AND NOT b.admin_paused
      AND (b.mp_user_id IS NOT NULL OR b.settles_via_platform)
      AND p.is_available
    GROUP BY p.id, b.id
  ),
  rankeadas AS (
    SELECT v.*,
           row_number() OVER (
             PARTITION BY v.business_slug
             ORDER BY v.unidades DESC, v.name
           ) AS puesto
    FROM ventas v
  )
  SELECT product_id, name, price, image_url,
         business_slug, business_name, business_open, unidades
  FROM rankeadas
  WHERE puesto <= 2
  ORDER BY unidades DESC, name
  LIMIT p_limit;
$$;

COMMENT ON FUNCTION public.top_products IS
  'Productos más vendidos de una ciudad (pedidos no cancelados, máx. 2 por comercio), de comercios que hoy pueden recibir pedidos. Para la fila "Lo más pedido" del home.';

-- Postgres regala EXECUTE a PUBLIC en cada función nueva (lección de la
-- migración 125): se revoca primero y se concede explícito. anon la necesita
-- — el home se sirve con la clave pública y es catálogo público.
REVOKE ALL ON FUNCTION public.top_products(text, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.top_products(text, int) TO anon, authenticated, service_role;
