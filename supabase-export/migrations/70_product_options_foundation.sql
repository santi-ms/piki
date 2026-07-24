-- Fase 1 de opciones/variantes de productos (modificadores). Un solo modelo
-- cubre tamaños, extras con precio, "elegí N gustos" (heladería) y combos:
--   product_option_groups  = biblioteca reutilizable del comercio (ej. "Gustos")
--   product_options        = las opciones de cada grupo, con +/- de precio
--   product_option_group_links = asigna un grupo a un producto, con cuántas se
--     eligen (min/max). El mismo grupo "Gustos" se asigna con min=max=2 en el
--     1/4 kg y min=max=3 en el 1/2 kg — la lista se escribe una sola vez.
-- El precio y la validación (min/max) los hará create_order en la Fase 3.

CREATE TABLE public.product_option_groups (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name        text NOT NULL,
  display_order int NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_option_groups_business_idx ON public.product_option_groups(business_id);

CREATE TABLE public.product_options (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    uuid NOT NULL REFERENCES public.product_option_groups(id) ON DELETE CASCADE,
  name        text NOT NULL,
  price_delta numeric(10,2) NOT NULL DEFAULT 0,
  display_order int NOT NULL DEFAULT 0,
  is_available boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_options_group_idx ON public.product_options(group_id);

CREATE TABLE public.product_option_group_links (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  group_id    uuid NOT NULL REFERENCES public.product_option_groups(id) ON DELETE CASCADE,
  min_select  int NOT NULL DEFAULT 0,
  max_select  int NOT NULL DEFAULT 1,
  display_order int NOT NULL DEFAULT 0,
  UNIQUE (product_id, group_id)
);
CREATE INDEX product_option_group_links_product_idx ON public.product_option_group_links(product_id);

-- Snapshot de las opciones elegidas en cada línea del pedido (para que el
-- comercio/rider vean exactamente qué eligió el cliente, y quede el precio).
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS selected_options jsonb;

-- ── RLS (mismo patrón que products: lectura pública, escritura del dueño, admin) ──
ALTER TABLE public.product_option_groups      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_options            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_option_group_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY product_option_groups_public_read ON public.product_option_groups
  FOR SELECT USING (true);
CREATE POLICY product_option_groups_owner_write ON public.product_option_groups
  FOR ALL USING (business_id IN (SELECT id FROM businesses WHERE owner_id = auth.uid()));
CREATE POLICY product_option_groups_admin_all ON public.product_option_groups
  FOR ALL USING (public.is_admin());

CREATE POLICY product_options_public_read ON public.product_options
  FOR SELECT USING (true);
CREATE POLICY product_options_owner_write ON public.product_options
  FOR ALL USING (group_id IN (
    SELECT g.id FROM product_option_groups g
    JOIN businesses b ON b.id = g.business_id
    WHERE b.owner_id = auth.uid()));
CREATE POLICY product_options_admin_all ON public.product_options
  FOR ALL USING (public.is_admin());

CREATE POLICY product_option_group_links_public_read ON public.product_option_group_links
  FOR SELECT USING (true);
CREATE POLICY product_option_group_links_owner_write ON public.product_option_group_links
  FOR ALL USING (product_id IN (
    SELECT p.id FROM products p
    JOIN businesses b ON b.id = p.business_id
    WHERE b.owner_id = auth.uid()));
CREATE POLICY product_option_group_links_admin_all ON public.product_option_group_links
  FOR ALL USING (public.is_admin());

GRANT SELECT ON public.product_option_groups, public.product_options, public.product_option_group_links TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_option_groups, public.product_options, public.product_option_group_links TO authenticated;
