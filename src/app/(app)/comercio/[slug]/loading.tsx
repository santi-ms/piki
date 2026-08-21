/**
 * Esqueleto de la pantalla de un comercio.
 *
 * Sin este archivo, Next subía al loading.tsx del segmento padre, que es la
 * grilla de comercios del inicio: tocabas un local y lo que veías cargando
 * era la lista de la que acababas de salir, como si el toque te hubiera
 * devuelto atrás.
 *
 * Copia la forma real de la pantalla: hero de h-56, la tarjeta de info que
 * sube por encima con -mt-5, y filas de producto con el texto a la izquierda
 * y el cuadrado de foto a la derecha, que es como se ve ProductCard.
 */
export default function ComercioLoading() {
  return (
    <div className="min-h-dvh bg-surface-container-lowest">
      {/* Hero */}
      <div className="h-56 md:h-72 bg-surface-container-high animate-pulse" />

      {/* Tarjeta de info, montada sobre el hero */}
      <div className="relative -mt-5 rounded-t-3xl bg-surface-container-lowest px-4 pt-5 pb-4">
        <div className="h-7 w-2/3 rounded-full bg-surface-container-high animate-pulse mb-3" />
        <div className="flex gap-3">
          <div className="h-5 w-20 rounded-full bg-surface-container-high animate-pulse" />
          <div className="h-5 w-24 rounded-full bg-surface-container-high animate-pulse" />
          <div className="h-5 w-16 rounded-full bg-surface-container-high animate-pulse" />
        </div>
      </div>

      {/* Navegador de categorías */}
      <div className="flex gap-2 px-4 py-3 overflow-hidden">
        {[64, 88, 72, 96].map((w, i) => (
          <div
            key={i}
            style={{ width: w }}
            className="h-9 shrink-0 rounded-full bg-surface-container-high animate-pulse"
          />
        ))}
      </div>

      {/* Productos */}
      <div className="px-4 pb-8 space-y-4">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-start gap-3">
            <div className="flex-1 space-y-2 pt-1">
              <div className="h-5 w-1/2 rounded-full bg-surface-container-high animate-pulse" />
              <div className="h-4 w-4/5 rounded-full bg-surface-container-high animate-pulse" />
              <div className="h-5 w-20 rounded-full bg-surface-container-high animate-pulse" />
            </div>
            <div className="size-24 shrink-0 rounded-2xl bg-surface-container-high animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
