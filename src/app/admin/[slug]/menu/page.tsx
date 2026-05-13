import { notFound } from "next/navigation";
import { getMyBusinessBySlug } from "@/lib/owner-queries";
import { getBusinessMenu } from "@/lib/queries";
import { MenuEditor } from "./menu-editor";

export default async function MenuPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const { categories, products } = await getBusinessMenu(business.id);
  const businessCategorySlug = Array.isArray(business.category)
    ? (business.category[0]?.slug ?? null)
    : (business.category?.slug ?? null);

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
      />
    </div>
  );
}
