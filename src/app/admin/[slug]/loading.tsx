// El esqueleto de admin/loading.tsx no cubre el caso más frecuente: cambiar de
// sección DENTRO del panel. Ahí el segmento que cambia es hijo de [slug], y el
// límite de Suspense de admin/ queda por encima de lo que cambió — Next no lo
// muestra, la pantalla vieja se congela y el clic parece no haber hecho nada
// hasta que el servidor terminó todas las consultas (~1s). Este archivo pone el
// límite donde cambian las secciones: el clic pinta el esqueleto al instante y
// el contenido llega streaming.
export default function Loading() {
  return (
    <div className="px-4 md:px-8 py-6 max-w-5xl mx-auto animate-pulse">
      <div className="h-8 w-56 bg-surface-container rounded-lg mb-2" />
      <div className="h-4 w-72 bg-surface-container-low rounded mb-6" />
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl p-4 shadow-card"
          >
            <div className="h-5 w-48 bg-surface-container rounded mb-2" />
            <div className="h-4 w-64 bg-surface-container-low rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
