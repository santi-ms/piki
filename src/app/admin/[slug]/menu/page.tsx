import { soloDueno } from "@/lib/owner-queries";
import { getBusinessMenu } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { MenuEditor } from "./menu-editor";

export default async function MenuPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await soloDueno(slug);

  // El editor ve también los productos pausados: es el único lugar desde donde
  // se pueden volver a activar.
  const { categories, products } = await getBusinessMenu(business.id, {
    includePaused: true,
    comoComercio: true,
  });
  const businessCategorySlug = Array.isArray(business.category)
    ? (business.category[0]?.slug ?? null)
    : (business.category?.slug ?? null);

  // Grupos de opciones (biblioteca reutilizable) + asignaciones a productos.
  const supabase = await createClient();
  const productIds = products.map((p) => p.id);
  const [groupsRes, linksRes] = await Promise.all([
    supabase
      .from("product_option_groups")
      .select(
        // price_delta:base_price_delta — el precio que cargó el comercio, no el
        // que ve el cliente (ver getBusinessMenu).
        "id, name, display_order, options:product_options(id, name, price_delta:base_price_delta, is_available, display_order)",
      )
      .eq("business_id", business.id)
      .order("display_order"),
    supabase
      .from("product_option_group_links")
      .select("product_id, group_id, min_select, max_select")
      .in("product_id", productIds),
  ]);

  return (
    <div className="px-4 md:px-8 py-6 max-w-4xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-1">Menú</h1>
      <p className="text-body-sm text-on-surface-variant mb-5">
        Gestioná las categorías y los productos que ven tus clientes.
      </p>
      <MenuEditor
        slug={slug}
        businessId={business.id}
        businessCategorySlug={businessCategorySlug}
        categories={categories}
        products={products}
        optionGroups={groupsRes.data ?? []}
        productLinks={linksRes.data ?? []}
      />
    </div>
  );
}
