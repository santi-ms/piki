// El esqueleto de reserva del grupo (app): el que ven las pantallas que no
// traen uno propio.
//
// Hasta acá era una grilla de seis tarjetas de comercio con portada, o sea el
// esqueleto del inicio. Pero el inicio tiene el suyo desde hace rato, así que
// esta grilla no le servía a nadie: la veían /perfil/direcciones,
// /perfil/editar, /perfil/soporte y /ruleta, que no se parecen en nada. Tocabas
// "Mis direcciones" y por medio segundo aparecían seis restaurantes cargando.
//
// Un esqueleto tiene que prometer la forma de lo que viene. Como este es el de
// reserva y no sabe qué pantalla va a tapar, promete lo único que esas cuatro
// tienen en común: el encabezado con la flecha de volver y un par de tarjetas
// apiladas en una columna angosta. Es honesto para cualquiera de ellas, y para
// la próxima que se agregue sin esqueleto propio.
export default function Loading() {
  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10 animate-pulse">
      {/* Encabezado: flecha + título + bajada */}
      <div className="flex items-center gap-3 mb-5">
        <div className="size-11 shrink-0 rounded-full bg-surface-container" />
        <div className="flex-1 space-y-2">
          <div className="h-5 w-2/5 bg-surface-container rounded" />
          <div className="h-3 w-1/4 bg-surface-container-low rounded" />
        </div>
      </div>

      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-2.5"
          >
            <div className="h-4 w-1/2 bg-surface-container rounded" />
            <div className="h-3 w-3/4 bg-surface-container-low rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}
