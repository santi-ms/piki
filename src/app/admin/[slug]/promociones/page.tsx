import { Clock } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import { soloDueno } from "@/lib/owner-queries";
import { createClient } from "@/lib/supabase/server";
import { qrPath } from "@/lib/qr";
import { CartelQR } from "./cartel-qr";
import { Premios, type PremioFila } from "./premios";

// El cartel es papel: una vez impreso y pegado en el mostrador, no hay deploy
// que lo corrija. Por eso el QR apunta al dominio de verdad y no a
// NEXT_PUBLIC_SITE_URL, que en un deploy de preview sería la URL del preview
// y dejaría al comercio con cien carteles apuntando a una nada.
const DOMINIO_PUBLICO = "https://piki.ar";

// Los puntos que deja un pedido promedio de este comercio. Con menos de tres
// pedidos entregados el promedio no significa nada, así que se usa el de la
// plataforma (un pedido típico de Piki ronda los 150 puntos) para no
// mostrarle cuentas hechas sobre un solo pedido.
function promediosSubtotales(filas: { subtotal: number | null }[] | null) {
  const montos = (filas ?? []).map((f) => Number(f.subtotal ?? 0));
  if (montos.length < 3) return 150;
  const promedio = montos.reduce((a, b) => a + b, 0) / montos.length;
  return Math.max(1, Math.floor(promedio / 100));
}

export default async function PromocionesPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  // soloDueno deja pasar al admin de Piki: el que tiene la impresora para los
  // carteles es él, no los comercios.
  const business = await soloDueno(slug);

  const url = `${DOMINIO_PUBLICO}/comercio/${business.slug}`;
  const { d, modulos } = qrPath(url);

  const supabase = await createClient();
  const [premiosRes, promedioRes] = await Promise.all([
    supabase
      .from("loyalty_rewards")
      .select(
        "id, nombre, descripcion, puntos, tipo, valor, min_order_amount, stock, is_active, loyalty_redemptions(count)",
      )
      .eq("business_id", business.id)
      .order("puntos", { ascending: true }),
    // Cuántos puntos deja un pedido acá. Sirve para traducirle al comercio
    // "400 puntos" a "unos 3 pedidos", que es lo único que puede evaluar.
    supabase
      .from("orders")
      .select("subtotal")
      .eq("business_id", business.id)
      .eq("status", "delivered")
      .limit(50),
  ]);

  const premios: PremioFila[] = (premiosRes.data ?? []).map((p) => ({
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    puntos: p.puntos,
    tipo: p.tipo as PremioFila["tipo"],
    valor: p.valor !== null ? Number(p.valor) : null,
    min_order_amount:
      p.min_order_amount !== null ? Number(p.min_order_amount) : null,
    stock: p.stock,
    is_active: p.is_active,
    canjeados: p.loyalty_redemptions?.[0]?.count ?? 0,
  }));

  const entregados = promediosSubtotales(promedioRes.data);


  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-headline-lg font-bold mb-1">Promociones</h1>
        <p className="text-body-sm text-on-surface-variant">
          Herramientas para que te pidan más.
        </p>
      </div>

      {business.status === "active" ? (
        <div className="space-y-4">
          <Premios
            slug={slug}
            premios={premios}
            puntosPorPedidoPromedio={entregados}
          />
          <CartelQR
            nombre={business.name}
            url={url}
            qrD={d}
            qrModulos={modulos}
          />
        </div>
      ) : (
        // Sin esto, un comercio en revisión podía imprimir un cartel que lleva
        // a una página que todavía no existe.
        //
        // El reloj va tenido de primary: esto no es "no hay nada", es "todavía
        // no" — el cartel aparece solo cuando se active. El círculo queda en el
        // gris de la pieza, que es el que usan todos los vacíos de la app.
        <EmptyState
          icon={<Clock className="size-9 text-primary" />}
          title="Todavía no podés imprimir el cartel"
          description="Tu comercio tiene que estar activo en Piki para que el código lleve a algún lado. Apenas se active, el cartel aparece acá."
        />
      )}
    </div>
  );
}
