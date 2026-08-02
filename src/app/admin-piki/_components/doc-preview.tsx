// Los documentos NO se muestran incrustados: se abren al tocarlos.
//
// Antes esto renderizaba un <Image unoptimized> con la foto del DNI. Como el
// optimizador de Vercel no puede tocar una URL firmada (rechaza el query
// string con 400), el navegador bajaba el archivo ORIGINAL —1,5 MB promedio,
// hasta 5 MB— para mostrarlo en una miniatura de 200 píxeles. Con los
// pendientes de un día normal eran ~13 MB por cada carga de esta página, y
// nadie puede leer un DNI a ese tamaño: había que abrirlo igual.
//
// Ahora la miniatura es una tarjeta liviana y el archivo se descarga sólo
// cuando el admin decide mirarlo.
//
// Vive acá y no dentro de una página porque lo usan las dos pantallas que
// muestran documentación: la home del panel (aprobaciones pendientes) y la
// ficha del repartidor.
export function DocPreview({ label, url }: { label: string; url: string }) {
  // Las URLs firmadas de Supabase tienen query params (?token=…), por lo
  // que endsWith(".pdf") siempre es false. Chequeamos el pathname.
  const isPdf = (() => {
    try {
      return new URL(url).pathname.toLowerCase().endsWith(".pdf");
    } catch {
      return url.toLowerCase().includes(".pdf");
    }
  })();
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="block group"
    >
      <span className="text-label-md text-on-surface-variant mb-1 block">
        {label}
      </span>
      <div className="aspect-video w-full rounded-lg bg-surface-container flex flex-col items-center justify-center gap-1 text-body-sm text-on-surface-variant group-hover:bg-surface-container-high transition-colors">
        <span className="text-xl" aria-hidden>
          {isPdf ? "📄" : "🖼️"}
        </span>
        <span>{isPdf ? "Ver PDF" : "Ver foto"} ↗</span>
      </div>
    </a>
  );
}

// Hueco para un documento que el repartidor nunca subió. En la ficha importa
// que se vea el faltante y no que la grilla quede corta: de los 28 repartidores
// hay 12 aprobados con papeles incompletos, y ese dato sólo sirve si salta a la
// vista.
export function DocMissing({ label }: { label: string }) {
  return (
    <div>
      <span className="text-label-md text-on-surface-variant mb-1 block">
        {label}
      </span>
      <div className="aspect-video w-full rounded-lg border border-dashed border-outline-variant/60 flex items-center justify-center text-body-sm text-on-surface-variant">
        Sin subir
      </div>
    </div>
  );
}
