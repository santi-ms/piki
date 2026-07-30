// La pantalla que se abre desde la notificación push. Dibuja la forma real:
// header con la flecha, el hero de seguimiento, el mapa y las tarjetas de
// detalle. Antes heredaba el esqueleto del home (una grilla de comercios), que
// es exactamente la pantalla que el cliente NO estaba buscando en ese momento.
export default function Loading() {
  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10 animate-pulse">
      <div className="flex items-center gap-3 mb-5">
        <div className="size-10 shrink-0 bg-surface-container rounded-full" />
        <div className="h-5 w-32 bg-surface-container rounded" />
      </div>

      {/* Hero de seguimiento */}
      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-3 mb-4">
        <div className="h-6 w-2/3 bg-surface-container rounded" />
        <div className="h-4 w-1/2 bg-surface-container-low rounded" />
        <div className="h-1.5 w-full bg-surface-container rounded-full mt-4" />
      </div>

      {/* Mapa del recorrido */}
      <div className="h-[220px] w-full bg-surface-container rounded-2xl mb-4" />

      {/* Detalle */}
      {Array.from({ length: 2 }).map((_, i) => (
        <div
          key={i}
          className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-2 mb-4"
        >
          <div className="h-4 w-1/3 bg-surface-container rounded" />
          <div className="h-3 w-full bg-surface-container-low rounded" />
          <div className="h-3 w-4/5 bg-surface-container-low rounded" />
        </div>
      ))}
    </div>
  );
}
