/**
 * Esqueleto del inicio.
 *
 * Este contenido vivía dentro de inicio/page.tsx envuelto en un <Suspense>,
 * y no se mostraba nunca: para cuando se arma el JSX, el Promise.all de los
 * datos ya se resolvió y HomeClient recibe todo listo, así que no hay nada
 * que suspender. Quien suspende es la página entera mientras espera esos
 * datos, y eso lo cubre el loading.tsx del segmento — que era el genérico
 * (una grilla de tarjetas sin barra naranja, sin promo y sin mosaico).
 *
 * Acá sí se muestra, y promete la forma real de lo que viene.
 *
 * La franja naranja de arriba está a propósito: el TopBar se rinde dentro de
 * page.tsx, no en el layout, así que durante la carga no existe. Sin esta
 * banda, el header aparecería recién al terminar y empujaría todo hacia
 * abajo — el salto que hacía sentir que la app "se rearma" en dos etapas.
 */
export default function InicioLoading() {
  return (
    <>
      {/* Barra superior + buscador */}
      <div className="bg-primary pt-safe-3 px-4 pb-4">
        <div className="max-w-5xl mx-auto">
          <div className="h-5 w-40 rounded-full bg-white/25 animate-pulse mb-3" />
          <div className="h-12 rounded-full bg-white/30 animate-pulse" />
        </div>
      </div>

      {/* Promo */}
      <div className="px-4 md:px-12 pt-4 mb-6">
        <div className="max-w-5xl mx-auto h-[104px] rounded-2xl bg-surface-container-high animate-pulse" />
      </div>

      {/* Mosaico de rubros */}
      <div className="px-4 md:px-12 mb-6">
        <div className="max-w-5xl mx-auto">
          <div className="h-6 w-36 mb-3 rounded-full bg-surface-container-high animate-pulse" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="col-span-2 h-[84px] rounded-2xl bg-surface-container-high animate-pulse" />
            <div className="h-[76px] rounded-2xl bg-surface-container-high animate-pulse" />
            <div className="h-[76px] rounded-2xl bg-surface-container-high animate-pulse" />
          </div>
        </div>
      </div>

      {/* Comercios */}
      <div className="px-4 md:px-12 py-4">
        <div className="max-w-5xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 sm:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="sm:rounded-2xl overflow-hidden bg-surface-container-lowest sm:shadow-card"
            >
              <div className="aspect-[16/8] sm:aspect-[16/9] bg-surface-container-high animate-pulse" />
              <div className="p-4 space-y-2">
                <div className="h-5 w-2/3 rounded-full bg-surface-container-high animate-pulse" />
                <div className="h-4 w-1/3 rounded-full bg-surface-container-high animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
