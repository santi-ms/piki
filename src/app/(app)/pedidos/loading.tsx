// Sin este archivo, /pedidos heredaba el loading del grupo de rutas, que es el
// esqueleto del home: una grilla de seis tarjetas de comercio con portada. El
// cliente tocaba la notificación "tu pedido está en camino", veía seis
// restaurantes cargando y por medio segundo creía que había abierto mal la app.
// Un esqueleto tiene que prometer la forma de lo que viene.
export default function Loading() {
  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10 animate-pulse">
      <div className="h-7 w-40 bg-surface-container rounded-lg mb-5" />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl p-4 shadow-card flex items-center gap-3"
          >
            <div className="size-14 shrink-0 bg-surface-container rounded-xl" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 bg-surface-container rounded" />
              <div className="h-3 w-1/3 bg-surface-container-low rounded" />
              <div className="h-4 w-24 bg-surface-container rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
