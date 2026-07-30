// Favoritos sí es una lista de comercios, pero en una sola columna con tarjetas
// anchas — no la grilla de tres del home, que es lo que heredaba.
export default function Loading() {
  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10 animate-pulse">
      <div className="h-7 w-36 bg-surface-container rounded-lg mb-5" />
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-card"
          >
            <div className="aspect-video bg-surface-container" />
            <div className="p-4 space-y-2">
              <div className="h-5 w-1/2 bg-surface-container rounded" />
              <div className="h-3 w-1/3 bg-surface-container-low rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
