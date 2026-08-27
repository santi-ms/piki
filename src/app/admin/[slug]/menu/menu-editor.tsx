"use client";

import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, X, Pencil, Sparkles } from "@/components/icons";
import { formatARS } from "@/lib/utils";
import { useModal } from "@/lib/use-modal";
import { ImageUploader } from "@/components/image-uploader";
import { ProductImagePlaceholder } from "@/components/product-image-placeholder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createCategoryAction,
  renameCategoryAction,
  deleteCategoryAction,
  createProductAction,
  updateProductAction,
  toggleProductAvailableAction,
  deleteProductAction,
  setProductOptionGroupsAction,
  createOptionGroupWithOptionsAction,
  type ProductInput,
  type ProductGroupLink,
} from "./actions";
import {
  OptionGroupsManager,
  parsePrice,
  type OptionGroup,
} from "./option-groups-manager";
import { MenuScanModal } from "./menu-scan-modal";
import { BulkPriceModal } from "./bulk-price-modal";

type Category = { id: string; name: string; display_order: number };
type Product = {
  id: string;
  product_category_id: string | null;
  name: string;
  description: string | null;
  price: number;
  /** Precio anterior, para mostrar la promo tachada. null = sin promo. */
  compare_at_price: number | null;
  image_url: string | null;
  image_thumb_url: string | null;
  is_available: boolean;
};

type ProductLink = {
  product_id: string;
  group_id: string;
  min_select: number;
  max_select: number;
};

export function MenuEditor({
  slug,
  businessId,
  businessCategorySlug,
  categories,
  products,
  optionGroups,
  productLinks,
}: {
  slug: string;
  businessId: string;
  businessCategorySlug: string | null;
  categories: Category[];
  products: Product[];
  optionGroups: OptionGroup[];
  productLinks: ProductLink[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  // null = modal cerrado. "" = abrir sin categoría (queda en "Sin categoría").
  // Un id = abrir precargando esa categoría.
  const [newProductCat, setNewProductCat] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [preciosOpen, setPreciosOpen] = useState(false);

  // Filtro por nombre, en el cliente. La lista completa ya está en memoria, así
  // que no cuesta una consulta más. Con 140 productos —el caso de San Telmo—
  // encontrar uno para corregirle el precio era scrollear a ojo.
  const [busqueda, setBusqueda] = useState("");
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q),
    );
  }, [products, busqueda]);

  const grouped = categories.map((c) => ({
    ...c,
    items: visibles.filter((p) => p.product_category_id === c.id),
  }));
  const orphan = visibles.filter((p) => !p.product_category_id);
  // El vacío de "cargá tu carta" mira los productos DE VERDAD, no los
  // filtrados: si no, buscar algo que no existe te ofrecía escanear la carta de
  // nuevo sobre una carta llena.
  const menuIsEmpty = categories.length === 0 && products.length === 0;
  const buscando = busqueda.trim() !== "";

  const run = (
    fn: () => Promise<{ ok: true } | { error: string }>,
    onSuccess?: () => void,
  ) => {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if (r && "error" in r) setError(r.error ?? "Algo salió mal.");
      else {
        onSuccess?.();
        router.refresh();
      }
    });
  };

  const addCategory = () => {
    if (!newCategory.trim()) return;
    run(
      () => createCategoryAction(slug, businessId, newCategory),
      () => setNewCategory(""),
    );
  };

  return (
    <>
      <MenuScanModal
        slug={slug}
        open={scanOpen}
        onClose={() => setScanOpen(false)}
      />

      <BulkPriceModal
        slug={slug}
        businessId={businessId}
        open={preciosOpen}
        onClose={() => setPreciosOpen(false)}
        categorias={categories}
        productos={products}
      />

      {menuIsEmpty ? (
        /* Menú vacío = momento de activación. Antes acá había un cartel sin
           acción que mandaba a "creá una categoría primero", y no existía
           forma de cargar un producto sin inventar antes una taxonomía: el
           comercio chocaba una pared en el paso 1. Ahora el camino principal
           es la foto de la carta, y las categorías pasan a ser opcionales y
           posteriores. */
        <section className="bg-surface-container-lowest rounded-2xl p-6 md:p-8 shadow-card mb-4 text-center">
          <span className="size-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Sparkles className="size-7 text-primary" />
          </span>
          <h2 className="text-headline-lg font-black text-on-surface mb-1">
            Cargá tu carta
          </h2>
          <p className="text-body-md text-on-surface-variant mb-6 max-w-sm mx-auto">
            Sacale una foto y armamos el menú por vos. Después revisás los
            precios antes de guardarlo.
          </p>
          <div className="flex flex-col sm:flex-row gap-2 sm:justify-center">
            <Button
              type="button"
              size="lg"
              onClick={() => setScanOpen(true)}
              className="shadow-floating"
            >
              <Sparkles className="size-4" />
              Cargar desde una foto
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              onClick={() => setNewProductCat("")}
            >
              <Plus className="size-4" />
              Agregar un producto
            </Button>
          </div>
          <p className="text-label-md text-on-surface-variant mt-4">
            Las categorías (Pizzas, Bebidas…) las podés crear después.
          </p>
        </section>
      ) : (
        <>
          {/* Carga asistida: el comercio saca una foto de su carta y la IA arma
              el menú. Ahorra la parte más tediosa del onboarding. */}
          <button
            type="button"
            onClick={() => setScanOpen(true)}
            className="w-full mb-4 bg-primary/5 border border-primary/30 hover:border-primary rounded-2xl p-4 flex items-center gap-3 text-left transition-colors"
          >
            <span className="size-10 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
              <Sparkles className="size-5 text-primary" />
            </span>
            <span className="min-w-0">
              <span className="block text-body-md font-bold text-on-surface">
                Cargar desde una foto de tu carta
              </span>
              <span className="block text-body-sm text-on-surface-variant">
                Sacale una foto y cargamos los productos por vos. Después revisás.
              </span>
            </span>
          </button>

          {/* Aumento por porcentaje. Con los aumentos mensuales que hay, tocar
              120 precios de a uno es media hora por mes. */}
          {products.length > 0 && (
            <button
              type="button"
              onClick={() => setPreciosOpen(true)}
              className="w-full mb-4 bg-surface-container-lowest border border-outline-variant/60 hover:border-primary rounded-2xl p-4 flex items-center gap-3 text-left transition-colors shadow-card"
            >
              <span className="size-10 rounded-full bg-tertiary-container/40 flex items-center justify-center shrink-0 text-tertiary font-black">
                %
              </span>
              <span className="min-w-0">
                <span className="block text-body-md font-bold text-on-surface">
                  Cambiar precios en bloque
                </span>
                <span className="block text-body-sm text-on-surface-variant">
                  Subí o bajá un porcentaje a todo el menú o a una categoría.
                </span>
              </span>
            </button>
          )}

          {/* Buscador. Aparece recién con 12 productos: con menos, la lista
              entera entra en una pantalla y el campo sería un estorbo. */}
          {products.length >= 12 && (
            <div className="mb-4">
              <Input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder={`Buscar entre ${products.length} productos`}
                aria-label="Buscar un producto de tu carta"
                // El buscador flota sobre el fondo de la página, no adentro de
                // una tarjeta: conserva la elevación que ya tenía.
                className="mt-0 bg-surface-container-lowest px-4 shadow-card"
              />
              {buscando && (
                <p className="text-label-md text-on-surface-variant mt-1.5 px-1">
                  {visibles.length === 0
                    ? "Ningún producto coincide."
                    : `${visibles.length} de ${products.length}`}
                </p>
              )}
            </div>
          )}

          <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-card mb-4 flex gap-2">
            <input
              type="text"
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Nueva categoría (ej: Pizzas)"
              className="min-w-0 flex-1 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
              onKeyDown={(e) => {
                if (e.key === "Enter") addCategory();
              }}
            />
            <Button
              type="button"
              onClick={addCategory}
              disabled={pending || !newCategory.trim()}
              className="shrink-0"
            >
              <Plus className="size-4" />
              Crear
            </Button>
          </div>
        </>
      )}

      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-3">
          {error}
        </p>
      )}

      <div className="space-y-6">
        {grouped.map((cat) => (
          <CategoryBlock
            key={cat.id}
            slug={slug}
            category={cat}
            onRename={(name) =>
              run(() => renameCategoryAction(slug, cat.id, name))
            }
            /* Borrar una categoría con productos adentro es seguro: la FK es
               ON DELETE SET NULL, así que los productos sobreviven y caen en
               "Sin categoría". Antes lo bloqueábamos y obligaba a reasignar
               producto por producto; ahora se avisa en el confirm. */
            onDelete={() => run(() => deleteCategoryAction(slug, cat.id))}
            onAddProduct={() => setNewProductCat(cat.id)}
            onEditProduct={(p) => setEditingProduct(p)}
            onToggleProduct={(p) =>
              run(() =>
                toggleProductAvailableAction(slug, p.id, !p.is_available),
              )
            }
            onDeleteProduct={(p) => {
              run(() => deleteProductAction(slug, p.id));
            }}
            businessCategorySlug={businessCategorySlug}
          />
        ))}

        {orphan.length > 0 && (
          <section className="bg-surface-container-lowest rounded-2xl p-4 shadow-card">
            <header className="flex items-center justify-between gap-2 mb-3">
              <div className="min-w-0">
                <h3 className="text-headline-md font-semibold truncate">
                  Sin categoría
                </h3>
                {/* "Sin categoría" a secas parecía un estado normal del menú.
                    Es un limbo: al cliente estos productos le aparecen sueltos
                    al final de la carta. Decirlo empuja a ordenarlos. */}
                <p className="text-label-md text-on-surface-variant">
                  Estos productos aparecen sueltos al final de tu carta. Editá
                  cada uno y asignale una categoría.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNewProductCat("")}
                className="shrink-0 bg-primary-container/20 text-primary font-semibold px-4 py-3.5 rounded-full text-label-md flex items-center gap-1"
              >
                <Plus className="size-3.5" /> Producto
              </button>
            </header>
            {orphan.map((p) => (
              <ProductRow
                key={p.id}
                product={p}
                onEdit={() => setEditingProduct(p)}
                onToggle={() =>
                  run(() =>
                    toggleProductAvailableAction(slug, p.id, !p.is_available),
                  )
                }
                onDelete={() => {
                  run(() => deleteProductAction(slug, p.id));
                }}
                businessCategorySlug={businessCategorySlug}
              />
            ))}
          </section>
        )}

      </div>

      {/* Biblioteca de grupos de opciones (tamaños, gustos, agregados…) */}
      <OptionGroupsManager slug={slug} businessId={businessId} groups={optionGroups} />

      {(editingProduct || newProductCat !== null) && (
        <ProductModal
          slug={slug}
          product={editingProduct}
          defaultCategoryId={newProductCat ?? editingProduct?.product_category_id}
          categories={categories}
          businessId={businessId}
          allGroups={optionGroups}
          initialLinks={
            editingProduct
              ? productLinks.filter((l) => l.product_id === editingProduct.id)
              : []
          }
          onClose={() => {
            setEditingProduct(null);
            setNewProductCat(null);
          }}
          onSave={(input, links, seguirCargando) => {
            setError(null);
            startTransition(async () => {
              const fail = (m: string) => {
                setError(m);
                toast.error(m);
              };
              let productId = editingProduct?.id;
              if (editingProduct) {
                const r = await updateProductAction(slug, editingProduct.id, input);
                if ("error" in r) { fail(r.error ?? "No se pudo guardar."); return; }
              } else {
                const r = await createProductAction(slug, businessId, input);
                if ("error" in r) { fail(r.error ?? "No se pudo guardar."); return; }
                productId = r.id;
              }
              if (productId) {
                const lr = await setProductOptionGroupsAction(slug, productId, links);
                if ("error" in lr) { fail(lr.error ?? "No se pudieron guardar las opciones."); return; }
              }
              toast.success(editingProduct ? "Producto actualizado" : "Producto creado");
              // "Guardar y cargar otro" deja el modal abierto con la misma
              // categoría preseleccionada. Cargar 40 platos cerraba el modal 40
              // veces, y cada vez había que volver a buscar el botón, elegir la
              // categoría de nuevo y bajar hasta el final: era el camino más
              // largo posible para el trabajo más pesado del onboarding.
              if (!seguirCargando) {
                setEditingProduct(null);
                setNewProductCat(null);
              }
              router.refresh();
            });
          }}
          pending={pending}
        />
      )}
    </>
  );
}

function CategoryBlock({
  slug: _slug,
  category,
  onRename,
  onDelete,
  onAddProduct,
  onEditProduct,
  onToggleProduct,
  onDeleteProduct,
  businessCategorySlug,
}: {
  slug: string;
  category: { id: string; name: string; items: Product[] };
  onRename: (name: string) => void;
  onDelete: () => void;
  onAddProduct: () => void;
  onEditProduct: (p: Product) => void;
  onToggleProduct: (p: Product) => void;
  onDeleteProduct: (p: Product) => void;
  businessCategorySlug: string | null;
}) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(category.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-4 shadow-card">
      <header className="flex items-center justify-between gap-2 mb-3">
        {renaming ? (
          <div className="flex flex-wrap flex-1 gap-2">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { onRename(name); setRenaming(false); }
                if (e.key === "Escape") setRenaming(false);
              }}
              className="min-w-0 flex-1 basis-full sm:basis-0 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-1.5 text-headline-md font-semibold"
            />
            <Button
              type="button"
              size="sm"
              onClick={() => { onRename(name); setRenaming(false); }}
              className="shrink-0"
            >
              Guardar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setRenaming(false)}
              className="shrink-0"
            >
              Cancelar
            </Button>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-headline-md font-semibold truncate">
              {category.name}
            </h3>
            <button
              type="button"
              onClick={() => setRenaming(true)}
              aria-label="Renombrar categoría"
              className="shrink-0 size-7 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors"
            >
              <Pencil className="size-3.5" />
            </button>
          </div>
        )}
        {!renaming && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onAddProduct}
              className="bg-primary-container/20 text-primary font-semibold px-3 py-1.5 rounded-full text-label-md flex items-center gap-1"
            >
              <Plus className="size-3.5" /> Producto
            </button>
            {confirmingDelete ? (
              <span className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={() => { onDelete(); setConfirmingDelete(false); }}
                >
                  Confirmar
                </Button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="text-error font-semibold px-2 py-1.5 text-label-md"
              >
                Eliminar
              </button>
            )}
          </div>
        )}
      </header>

      {confirmingDelete && category.items.length > 0 && (
        <p className="text-body-sm text-on-surface bg-surface-container-low border border-outline-variant/60 rounded-xl px-3 py-2 mb-3">
          Se borra la categoría, pero{" "}
          <b>
            {category.items.length === 1
              ? "el producto no se borra"
              : `los ${category.items.length} productos no se borran`}
          </b>
          : quedan en <b>&ldquo;Sin categoría&rdquo;</b> y los podés reasignar
          desde cada producto.
        </p>
      )}

      {category.items.length === 0 ? (
        <p className="text-body-sm text-on-surface-variant">
          Sin productos todavía.
        </p>
      ) : (
        <ul className="divide-y divide-outline-variant/40">
          {category.items.map((p) => (
            <ProductRow
              key={p.id}
              product={p}
              onEdit={() => onEditProduct(p)}
              onToggle={() => onToggleProduct(p)}
              onDelete={() => onDeleteProduct(p)}
              businessCategorySlug={businessCategorySlug}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function ProductRow({
  product,
  onEdit,
  onToggle,
  onDelete,
  businessCategorySlug,
}: {
  product: Product;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
  businessCategorySlug: string | null;
}) {
  const [confirming, setConfirming] = useState(false);

  // La fila entera abre la edición. Antes había un botón "Editar" de 24px de
  // alto al lado de otros cuatro controles igual de chicos, y entre los cinco
  // dejaban al nombre del producto sin ancho. Con la fila tocable, los únicos
  // controles que quedan al costado son los dos que NO son editar, y los dos
  // llegan a los 44px del mínimo táctil.
  return (
    <li className="py-1">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onEdit}
          className="flex-1 min-w-0 flex items-center gap-3 text-left py-2 min-h-11 piki-pressable"
        >
          {product.image_url ? (
            <span className="relative size-14 rounded-lg overflow-hidden bg-surface-container-high shrink-0 block">
              {/* La miniatura, no la original. El cuadro mide 56px y la
                  original tiene 1280 de ancho: 91 kB contra 14 kB, y en la
                  carta de San Telmo son 140 productos — 12,7 MB por abrir la
                  pantalla en vez de 2. El egress de Supabase es el límite que
                  primero se toca en este proyecto. Mismo criterio que
                  product-card.tsx. */}
              <Image
                src={product.image_thumb_url || product.image_url}
                alt=""
                fill
                sizes="56px"
                className="object-cover"
              />
            </span>
          ) : (
            <ProductImagePlaceholder size="sm" category={businessCategorySlug} />
          )}
          <span className="flex-1 min-w-0 block">
            <span className="block text-body-md font-semibold line-clamp-1">
              {product.name}
            </span>
            {product.description ? (
              <span className="block text-body-sm text-on-surface-variant line-clamp-1">
                {product.description}
              </span>
            ) : null}
            <span className="block text-body-sm font-bold text-primary">
              {formatARS(Number(product.price))}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={product.is_available}
            className={`min-h-11 text-label-md font-semibold px-3 rounded-full ${
              product.is_available
                ? "bg-success-container text-on-success-container"
                : "bg-surface-container-high text-on-surface"
            }`}
          >
            {product.is_available ? "Disponible" : "Pausado"}
          </button>
          <button
            type="button"
            onClick={() => setConfirming((v) => !v)}
            aria-label={`Eliminar ${product.name}`}
            aria-expanded={confirming}
            className="size-11 shrink-0 rounded-full text-error flex items-center justify-center"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      {/* La confirmación va abajo y a lo ancho, no reemplazando al botón que se
          acaba de tocar: así el segundo toque nunca cae donde estaba el
          primero. Mismo criterio que rechazar un pedido. */}
      {confirming && (
        <div className="mt-1 mb-2 flex items-center gap-2 rounded-xl bg-error-container/50 px-3 py-2">
          <span className="flex-1 min-w-0 text-body-sm text-on-error-container">
            ¿Eliminar este producto?
          </span>
          <Button
            type="button"
            variant="ghost"
            onClick={() => setConfirming(false)}
          >
            No
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={() => { onDelete(); setConfirming(false); }}
          >
            Eliminar
          </Button>
        </div>
      )}
    </li>
  );
}

function ProductModal({
  slug,
  product,
  defaultCategoryId,
  categories,
  businessId,
  allGroups,
  initialLinks,
  onClose,
  onSave,
  pending,
}: {
  slug: string;
  product: Product | null;
  defaultCategoryId?: string | null;
  categories: Category[];
  businessId: string;
  allGroups: OptionGroup[];
  initialLinks: { group_id: string; min_select: number; max_select: number }[];
  onClose: () => void;
  onSave: (
    input: ProductInput,
    links: ProductGroupLink[],
    /** true = guardar y dejar el modal listo para el siguiente producto. */
    seguirCargando?: boolean,
  ) => void;
  pending: boolean;
}) {
  const panelRef = useModal(onClose);
  const router = useRouter();
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [price, setPrice] = useState(String(product?.price ?? ""));
  const [imageUrl, setImageUrl] = useState(product?.image_url ?? "");
  const [imageThumbUrl, setImageThumbUrl] = useState<string | null>(
    product?.image_thumb_url ?? null,
  );
  const [categoryId, setCategoryId] = useState<string | "">(
    (defaultCategoryId ?? product?.product_category_id ?? "") as string,
  );
  const priceValue = parseArsPrice(price);
  const priceValid = Number.isFinite(priceValue) && priceValue > 0;

  // La promo se puede cargar de dos formas, porque los comercios piensan de
  // las dos: "estaba 10.000" cuando bajan un producto puntual, y "hago 20%"
  // cuando arman una movida. Se guarda siempre lo mismo (el precio anterior);
  // el modo sólo cambia qué número se tipea.
  const [modoPromo, setModoPromo] = useState<"antes" | "pct">("antes");
  const [compareAt, setCompareAt] = useState(
    product?.compare_at_price ? String(product.compare_at_price) : "",
  );
  const [pct, setPct] = useState("");

  // El precio de ahora nunca se toca: es y sigue siendo lo que paga el cliente.
  // En modo porcentaje se calcula hacia atrás cuál sería el precio anterior.
  //
  // Se redondea el anterior para ARRIBA, a los 10 pesos: así el descuento que
  // termina viéndose es siempre MAYOR o igual al que el comercio pidió. Si se
  // redondeara para abajo, alguien que carga 15% podía terminar con un cartel
  // de 14% y pensar que el sistema le come descuento.
  //
  // El paso de 10 sale de probarlo: con 50 el cartel coincide con lo pedido en
  // el 98,8% de los casos y con 10 en el 99,9% (14.340 combinaciones de precio
  // y porcentaje). Con paso 5 da 100%, pero un precio anterior terminado en 5
  // se lee como inventado.
  const pctValue = Number(pct);
  const pctValido = Number.isFinite(pctValue) && pctValue >= 1 && pctValue <= 90;
  const compareAtValue =
    modoPromo === "antes"
      ? parseArsPrice(compareAt)
      : pctValido && priceValid
        ? Math.ceil(priceValue / (1 - pctValue / 100) / 10) * 10
        : NaN;

  // Válido sólo si además es MAYOR al precio de ahora: un "antes" más barato
  // que el "ahora" no es una promo, es un error que le miente al cliente. La
  // base tiene el mismo CHECK; acá se avisa antes de guardar para no
  // devolverle un error crudo de Postgres.
  const compareAtValid =
    Number.isFinite(compareAtValue) && compareAtValue > priceValue && priceValid;
  const descuentoPct = compareAtValid
    ? Math.floor(((compareAtValue - priceValue) / compareAtValue) * 100)
    : 0;

  // Lo que hay escrito en el campo que está a la vista, para decidir si el
  // formulario tiene una promo a medio cargar.
  const promoEscrita = modoPromo === "antes" ? compareAt.trim() : pct.trim();

  const guardarDeshabilitado =
    pending ||
    !name.trim() ||
    !priceValid ||
    // Con una promo escrita pero inválida no se guarda: si la dejáramos pasar
    // como null, el comercio creería que la cargó y en la carta no aparecería
    // nada.
    (promoEscrita !== "" && !compareAtValid);

  const guardar = (seguirCargando: boolean) => {
    onSave(
      {
        name,
        description,
        price: priceValue,
        compare_at_price: compareAtValid ? compareAtValue : null,
        image_url: imageUrl,
        image_thumb_url: imageThumbUrl,
        product_category_id: categoryId || null,
      },
      links,
      seguirCargando,
    );
    if (!seguirCargando) return;
    // Se limpia lo que cambia de un producto al siguiente y se DEJA la
    // categoría: quien carga de a muchos lo hace por categoría.
    setName("");
    setDescription("");
    setPrice("");
    setCompareAt("");
    setPct("");
    setImageUrl("");
    setImageThumbUrl(null);
  };

  // Cambiar de modo NO tiene que borrar la promo. Sin esto, alguien que abre un
  // producto con promo cargada, toca "% off" para mirar y guarda, la perdía sin
  // que nada se lo avisara: el campo nuevo estaba vacío y eso se guarda como
  // "sin promoción". Al cambiar se traduce el valor que ya había.
  const cambiarModo = (modo: "antes" | "pct") => {
    if (modo === modoPromo) return;
    if (modo === "pct" && compareAtValid && !pct.trim()) {
      setPct(String(descuentoPct));
    } else if (modo === "antes" && compareAtValid && !compareAt.trim()) {
      setCompareAt(String(compareAtValue));
    }
    setModoPromo(modo);
  };

  // Asignación de grupos de opciones a este producto (con mín/máx).
  const [assign, setAssign] = useState<
    Record<string, { assigned: boolean; min: number; max: number }>
  >(() => {
    const init: Record<string, { assigned: boolean; min: number; max: number }> = {};
    for (const g of allGroups) {
      const link = initialLinks.find((l) => l.group_id === g.id);
      init[g.id] = link
        ? { assigned: true, min: link.min_select, max: link.max_select }
        : { assigned: false, min: 0, max: 1 };
    }
    return init;
  });
  const setA = (
    gid: string,
    patch: Partial<{ assigned: boolean; min: number; max: number }>,
  ) => setAssign((cur) => ({ ...cur, [gid]: { ...cur[gid], ...patch } }));

  // Grupos creados sin salir de este modal. Van aparte porque `allGroups` es
  // una prop del servidor y el router.refresh() que la actualiza tarda: sin
  // esto, crear un grupo y guardar en el mismo movimiento lo perdía, porque
  // `links` se arma filtrando la lista del servidor.
  //
  // La lista se une por id, así que cuando el refresh llega y el grupo aparece
  // en `allGroups` no se duplica.
  const [gruposNuevos, setGruposNuevos] = useState<OptionGroup[]>([]);
  const grupos = useMemo(
    () => [
      ...allGroups,
      ...gruposNuevos.filter((n) => !allGroups.some((g) => g.id === n.id)),
    ],
    [allGroups, gruposNuevos],
  );

  // Formulario de "crear grupo" adentro del producto. Arranca con dos
  // renglones porque un grupo de una sola opción no es una elección.
  const [creandoGrupo, setCreandoGrupo] = useState(false);
  const [nombreGrupo, setNombreGrupo] = useState("");
  const [opcionesNuevas, setOpcionesNuevas] = useState([
    { name: "", precio: "" },
    { name: "", precio: "" },
  ]);
  const [creando, setCreando] = useState(false);

  const cancelarGrupo = () => {
    setCreandoGrupo(false);
    setNombreGrupo("");
    setOpcionesNuevas([
      { name: "", precio: "" },
      { name: "", precio: "" },
    ]);
  };

  const crearGrupo = async () => {
    const limpias = opcionesNuevas
      .map((o) => ({ name: o.name.trim(), price_delta: parsePrice(o.precio) }))
      .filter((o) => o.name !== "");
    if (!nombreGrupo.trim()) {
      toast.error("Ponele un nombre al grupo.");
      return;
    }
    if (limpias.length === 0) {
      toast.error("Cargá al menos una opción.");
      return;
    }
    setCreando(true);
    try {
      const r = await createOptionGroupWithOptionsAction(
        slug,
        businessId,
        nombreGrupo.trim(),
        limpias,
      );
      // Sin el `&& r.error`: con la condición compuesta TypeScript no descarta
      // la rama de error, y `r.id` seguía siendo string | undefined.
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      const nuevo: OptionGroup = {
        id: r.id,
        name: nombreGrupo.trim(),
        // Va al final, igual que lo ordena la función en la base.
        display_order: grupos.length + 1,
        options: limpias.map((o, i) => ({
          id: `nuevo-${r.id}-${i}`,
          name: o.name,
          price_delta: o.price_delta,
          is_available: true,
          display_order: i,
        })),
      };
      setGruposNuevos((cur) => [...cur, nuevo]);
      // Queda asignado y obligatorio de una: si lo estás creando desde el
      // producto es porque el producto lo necesita. Los mín/máx quedan a la
      // vista justo abajo para cambiarlos ahí mismo.
      setA(r.id, { assigned: true, min: 1, max: 1 });
      cancelarGrupo();
      toast.success(`Grupo "${nuevo.name}" creado y asignado.`);
      router.refresh();
    } finally {
      setCreando(false);
    }
  };

  const links: ProductGroupLink[] = grupos
    .filter((g) => assign[g.id]?.assigned)
    .map((g) => ({
      group_id: g.id,
      min_select: assign[g.id].min,
      max_select: Math.max(1, assign[g.id].max),
    }));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-end md:items-center justify-center p-4"
      // El fondo no cierra: este formulario se llena a mano y un toque al
      // costado tiraba todo lo escrito. Se sale por Cancelar o con Escape.
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        // Encabezado fijo, cuerpo que scrollea y pie fijo. Antes el panel
        // entero scrolleaba, así que en el teléfono el botón Guardar quedaba al
        // final de un formulario largo: había que recorrerlo entero cada vez
        // para llegar a guardar, y con el teclado abierto ni se veía.
        className="bg-surface-container-lowest w-full max-w-md rounded-2xl shadow-floating max-h-[90dvh] flex flex-col outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 pt-5 pb-3 shrink-0">
          <h3 className="text-headline-md font-semibold">
            {product ? "Editar producto" : "Nuevo producto"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="size-11 -mr-2 rounded-full flex items-center justify-center shrink-0"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5">
        <div className="space-y-3">
          <Input
            label="Nombre"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Field label="Descripción (opcional)">
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full min-h-11 bg-surface-container-low rounded-xl px-3 py-2.5 text-body-md border border-outline-variant/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40 resize-none"
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Input
                label="Precio (ARS)"
                type="text"
                inputMode="numeric"
                value={price}
                // Aceptamos solo dígitos y separadores; el parseo entiende el
                // formato argentino ("1.500" = mil quinientos). Antes era un
                // type=number que rompía con el punto de miles.
                onChange={(e) => setPrice(e.target.value.replace(/[^\d.,]/g, ""))}
                placeholder="Ej: 1500"
                error={
                  price.trim() !== "" && !priceValid
                    ? "Ingresá un precio válido"
                    : null
                }
              />
              {price.trim() !== "" && priceValid && (
                <p className="text-label-md text-success mt-1">
                  = {formatARS(priceValue)}
                </p>
              )}
            </div>
            <Field label="Categoría">
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full min-h-11 bg-surface-container-low rounded-xl px-3 py-2.5 text-body-md border border-outline-variant/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <option value="">Sin categoría</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {/* La promo: se carga el precio de ANTES, no el descuento. Es el
              número que el comercio tiene en la cabeza ("estaba 10.000, lo
              pongo a 8.000") y evita que tenga que calcular un porcentaje.
              El porcentaje lo saca Piki y lo muestra en la carta. */}
          <div>
            <span className="text-label-md text-on-surface-variant">
              Promoción (opcional)
            </span>
            <div className="mt-1 flex gap-2">
              <div className="flex rounded-xl bg-surface-container-low p-1 shrink-0">
                {(
                  [
                    ["antes", "Antes $"],
                    ["pct", "% off"],
                  ] as const
                ).map(([modo, etiqueta]) => (
                  <button
                    key={modo}
                    type="button"
                    onClick={() => cambiarModo(modo)}
                    className={
                      "min-h-9 px-3 rounded-lg text-label-md font-bold " +
                      (modoPromo === modo
                        ? "bg-primary text-on-primary"
                        : "text-on-surface-variant")
                    }
                  >
                    {etiqueta}
                  </button>
                ))}
              </div>
              {modoPromo === "antes" ? (
                <input
                  type="text"
                  inputMode="numeric"
                  value={compareAt}
                  onChange={(e) =>
                    setCompareAt(e.target.value.replace(/[^\d.,]/g, ""))
                  }
                  placeholder="Precio anterior. Ej: 10000"
                  className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
                />
              ) : (
                <input
                  type="number"
                  inputMode="numeric"
                  value={pct}
                  onChange={(e) => setPct(e.target.value)}
                  min={1}
                  max={90}
                  placeholder="Descuento. Ej: 20"
                  className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
                />
              )}
            </div>
            {promoEscrita === "" ? (
              <p className="text-label-md text-on-surface-variant mt-1">
                Dejalo vacío si no está en promoción. El precio de arriba no se
                toca: es lo que paga el cliente.
              </p>
            ) : compareAtValid ? (
              <p className="text-label-md text-success mt-1">
                Se va a ver {formatARS(priceValue)} con{" "}
                {formatARS(compareAtValue)} tachado al lado y un cartel de −
                {descuentoPct}%.
              </p>
            ) : (
              <p className="text-label-md text-error mt-1">
                {modoPromo === "antes"
                  ? "El precio anterior tiene que ser mayor al de ahora."
                  : "Poné un descuento entre 1% y 90%."}
              </p>
            )}
          </div>

          <ImageUploader
            bucket="products"
            folder={businessId}
            value={imageUrl || null}
            // 320px: la lista del menú muestra la foto en un cuadro de 96,
            // que en pantalla de alta densidad son unos 288 reales.
            thumbWidth={320}
            onChange={(url, thumb) => {
              setImageUrl(url ?? "");
              setImageThumbUrl(thumb ?? null);
            }}
            label="Foto del producto (opcional)"
            aspect="square"
          />

          {/* Opciones del producto (tamaños, gustos, agregados…) — opcional */}
          <div>
            <span className="text-label-md text-on-surface-variant">
              Opciones (tamaños, gustos, agregados…)
            </span>
            {grupos.length === 0 && !creandoGrupo ? (
              <p className="text-body-sm text-on-surface-variant mt-1">
                Todavía no tenés grupos de opciones (tamaños, gustos,
                agregados). Podés crear uno acá mismo sin perder lo que
                escribiste.
              </p>
            ) : (
              <div className="mt-1 space-y-2">
                {grupos.map((g) => {
                  const a = assign[g.id];
                  const disponibles = g.options.filter(
                    (o) => o.is_available,
                  ).length;
                  return (
                    <div
                      key={g.id}
                      className="bg-surface-container-low rounded-xl px-3 py-2"
                    >
                      <label className="flex items-center gap-2 text-body-md">
                        <input
                          type="checkbox"
                          checked={a?.assigned ?? false}
                          onChange={(e) => setA(g.id, { assigned: e.target.checked })}
                          className="accent-primary"
                        />
                        <span className="font-semibold">{g.name}</span>
                        <span className="text-label-md text-on-surface-variant">
                          ({g.options.length}{" "}
                          {g.options.length === 1 ? "opción" : "opciones"})
                        </span>
                      </label>
                      {/* El aviso va acá, que es donde el comercio lo puede
                          arreglar. Antes el cliente se comía un grupo vacío y
                          el producto no se podía pedir; ahora el cliente ni lo
                          ve, así que si nadie avisa acá el grupo desaparece de
                          la app en silencio. */}
                      {disponibles === 0 && (
                        <p className="text-label-md text-on-error-container bg-error-container/50 rounded-lg px-2 py-1 mt-1.5">
                          Este grupo no tiene ninguna opción activa, así que no
                          se le muestra al cliente. Cargale opciones abajo, en
                          &ldquo;Grupos de opciones&rdquo;.
                        </p>
                      )}
                      {a?.assigned && (
                        <div className="flex items-center gap-2 mt-2 text-label-md text-on-surface-variant">
                          <span>El cliente elige — mín</span>
                          <input
                            type="number"
                            min={0}
                            value={a.min}
                            onChange={(e) =>
                              setA(g.id, { min: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-14 bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-2 py-1 text-body-sm"
                          />
                          <span>máx</span>
                          <input
                            type="number"
                            min={1}
                            value={a.max}
                            onChange={(e) =>
                              setA(g.id, { max: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-14 bg-surface-container-lowest border border-outline-variant/60 rounded-lg px-2 py-1 text-body-sm"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
                {grupos.length > 0 && (
                  <p className="text-label-md text-on-surface-variant">
                    Ej: Tamaño → mín 1, máx 1. Gustos (½ kg) → mín 3, máx 3.
                    Agregados → mín 0, máx 5.
                  </p>
                )}
              </div>
            )}

            {/* Crear un grupo sin salir del producto.
                Antes, para agregarle "Tamaño" a una pizza a mitad de carga
                había que guardar, cerrar, bajar hasta "Grupos de opciones",
                crear el grupo, cargarle las opciones, volver a abrir la pizza
                y asignárselo: siete pasos.
                El nombre y las opciones se piden JUNTOS a propósito. Un grupo
                vacío marcado como obligatorio deja el producto imposible de
                pedir, así que la única forma de crear uno es con al menos una
                opción adentro — y eso lo garantiza la función en la base, no
                este formulario. */}
            {creandoGrupo ? (
              <div className="mt-2 bg-surface-container-low rounded-xl p-3 space-y-2">
                <Input
                  label="Nombre del grupo"
                  value={nombreGrupo}
                  onChange={(e) => setNombreGrupo(e.target.value)}
                  placeholder="Tamaño"
                  autoFocus
                />
                <div className="space-y-2">
                  <span className="text-label-md text-on-surface-variant">
                    Opciones (el + o − es lo que le suma o resta al precio)
                  </span>
                  {opcionesNuevas.map((o, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        value={o.name}
                        onChange={(e) =>
                          setOpcionesNuevas((cur) =>
                            cur.map((x, j) =>
                              j === i ? { ...x, name: e.target.value } : x,
                            ),
                          )
                        }
                        placeholder={i === 0 ? "Chica" : "Grande"}
                        className="flex-1 min-w-0 min-h-11 bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2.5 text-body-md"
                      />
                      <input
                        value={o.precio}
                        onChange={(e) =>
                          setOpcionesNuevas((cur) =>
                            cur.map((x, j) =>
                              j === i ? { ...x, precio: e.target.value } : x,
                            ),
                          )
                        }
                        inputMode="decimal"
                        placeholder="0"
                        aria-label={`Precio extra de la opción ${i + 1}`}
                        className="w-24 shrink-0 min-h-11 bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2.5 text-body-md tabular-nums"
                      />
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setOpcionesNuevas((cur) => [...cur, { name: "", precio: "" }])
                    }
                  >
                    <Plus className="size-4" />
                    Agregar otra opción
                  </Button>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={cancelarGrupo}
                    disabled={creando}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    onClick={crearGrupo}
                    loading={creando}
                  >
                    Crear y asignar
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCreandoGrupo(true)}
                className="mt-2 text-primary"
              >
                <Plus className="size-4" />
                Crear un grupo nuevo
              </Button>
            )}
          </div>
        </div>
        </div>
        <div className="flex flex-wrap justify-end gap-2 px-5 py-4 shrink-0 border-t border-outline-variant/60 bg-surface-container-lowest rounded-b-2xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancelar
          </Button>
          {/* "Guardar y cargar otro" sólo al CREAR: editando no tiene sentido,
              y ahí el botón único evita elegir. Cargar 40 platos cerraba el
              modal 40 veces. */}
          {!product && (
            <Button
              type="button"
              variant="secondary"
              disabled={guardarDeshabilitado}
              onClick={() => guardar(true)}
              // Secundario pero en el color de la acción: entre "Cancelar" y
              // "Guardar" tiene que leerse como el mismo camino que el primario.
              className="text-primary border-primary/40"
            >
              Guardar y cargar otro
            </Button>
          )}
          <Button
            type="button"
            disabled={guardarDeshabilitado}
            loading={pending}
            onClick={() => guardar(false)}
          >
            Guardar
          </Button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

// Parseo de precio tolerante al formato argentino: el punto es separador de
// miles (se descarta) y la coma es decimal. Así "1.500" = 1500, "1.500,50" =
// 1500.5 y "1500" = 1500. Devuelve NaN si no hay un número válido.
function parseArsPrice(raw: string): number {
  const cleaned = raw.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  if (cleaned === "" || cleaned === ".") return NaN;
  return Number(cleaned);
}
