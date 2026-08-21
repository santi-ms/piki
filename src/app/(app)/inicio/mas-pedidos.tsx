import Link from "next/link";
import Image from "next/image";
import type { TopProduct } from "@/lib/queries";
import { formatARS } from "@/lib/utils";

// "Lo más pedido": los platos que la ciudad de verdad compró, con foto y
// precio. Vende el antojo concreto ("chipa $3.200"), no el rubro abstracto —
// es la sección que más convierte en las apps de delivery grandes, y acá sale
// de los pedidos reales, no de a quién queremos empujar.
//
// El orden es popularidad pura (máx. 2 productos por comercio, resuelto en la
// función top_products). El comercio cerrado se muestra atenuado y con su
// cartel, no escondido: a la noche los populares suelen estar cerrados y
// esconderlos vaciaría la fila.
export function MasPedidos({ productos }: { productos: TopProduct[] }) {
  if (productos.length === 0) return null;

  return (
    <section className="px-4 md:px-12 mb-4">
      <div className="max-w-5xl mx-auto">
        <h2 className="text-headline-md font-bold text-on-surface mb-3">
          Lo más pedido
        </h2>
        <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 md:-mx-12 md:px-12 pb-1">
          {productos.map((p) => (
            <Link
              key={p.product_id}
              href={`/comercio/${p.business_slug}`}
              className="piki-pressable w-36 shrink-0 bg-surface-container-lowest rounded-2xl shadow-card overflow-hidden"
            >
              <div className="relative aspect-square bg-surface-container-high">
                {p.image_url ? (
                  <Image
                    src={p.image_url}
                    alt={p.name}
                    fill
                    sizes="144px"
                    className="object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
                    <span className="text-headline-xl font-black text-primary/30">
                      {p.name[0]}
                    </span>
                  </div>
                )}
                {!p.business_open && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                    <span className="bg-black/70 text-white text-label-sm font-bold px-2.5 py-1 rounded-full">
                      Cerrado
                    </span>
                  </div>
                )}
              </div>
              <div className="p-2.5">
                <p className="text-body-sm font-semibold text-on-surface line-clamp-1">
                  {p.name}
                </p>
                <p className="text-body-sm font-bold text-on-surface">
                  {formatARS(Number(p.price))}
                </p>
                <p className="text-label-md text-on-surface-variant line-clamp-1 mt-0.5">
                  {p.business_name}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
