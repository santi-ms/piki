/**
 * Botón de descarga de la app de Android.
 *
 * Hermano de AppStoreButton: misma forma, mismo tamaño y misma regla de que
 * sin URL no se renderiza (un CTA muerto en la home es peor que no tener CTA).
 * La ficha de Play queda fija acá, con NEXT_PUBLIC_PLAY_STORE_URL como
 * override por si alguna vez cambia sin querer tocar código.
 *
 * El logo va inline por lo mismo que el de Apple: icons.tsx es un barrel de
 * lucide y lucide no trae logos de marca.
 */
const PLAY_STORE_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=ar.piki.app";

export function PlayStoreButton() {
  if (!PLAY_STORE_URL) return null;

  return (
    <a
      href={PLAY_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 w-full md:w-fit inline-flex items-center justify-center gap-3 bg-black text-white py-3 px-6 rounded-full shadow-card hover:bg-neutral-800 transition-colors"
    >
      <PlayLogo className="size-7 shrink-0" />
      {/* Formato de placa de tienda (verbo chico arriba, nombre abajo) y no un
          renglón único: "DESCARGAR EN ANDROID" en una línea pide 207px y en un
          teléfono de 320px sólo hay 138 — se partía en dos. Así el texto más
          ancho es "Google Play" (113px) y entra con margen en cualquier
          pantalla. */}
      <span className="flex flex-col items-start leading-tight">
        <span className="text-label-sm font-semibold opacity-75">
          DESCARGAR EN
        </span>
        <span className="text-body-md font-bold">Google Play</span>
      </span>
    </a>
  );
}

// El triángulo de Play es de cuatro colores; con currentColor quedaría un
// triángulo negro sobre fondo negro, así que los colores van fijos.
function PlayLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <path
        fill="#00D9FF"
        d="M47.6 14.7C40.2 22.4 36 34.4 36 50v412c0 15.6 4.2 27.6 11.6 35.3L49.9 500l230.7-230.7v-5.4L49.9 33.1z"
      />
      <path
        fill="#FFD200"
        d="M357.4 346.2l-76.8-76.8v-5.4l76.9-76.9 1.7 1 91.1 51.8c26 14.8 26 39 0 53.8l-91.1 51.7z"
      />
      <path
        fill="#FF3A44"
        d="M359.2 345.2l-78.6-78.6L47.6 499.3c8.6 9.1 22.7 10.2 38.7 1.1z"
      />
      <path
        fill="#00C853"
        d="M359.2 167.9L86.3 12.6C70.3 3.5 56.2 4.6 47.6 13.7l233 232.9z"
      />
    </svg>
  );
}
