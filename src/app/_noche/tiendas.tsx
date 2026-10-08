/**
 * Placas para bajar la app, en el formato que todo el mundo reconoce (logo,
 * "Descargar en" chico arriba y el nombre de la tienda abajo).
 *
 * Son claras y no negras como las de la home actual: el prototipo es de noche
 * y una placa negra desaparece sobre ese fondo. Apple y Google publican sus
 * placas en versión clara justamente para fondos oscuros.
 *
 * Los logos van inline (copiados de app-store-button y play-store-button):
 * icons.tsx es lucide, y lucide no trae logos de marca.
 */
const APP_STORE =
  process.env.NEXT_PUBLIC_APP_STORE_URL ??
  "https://apps.apple.com/ar/app/piki-delivery-argentina/id6792893418";
const PLAY_STORE =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=ar.piki.app";

export function Tiendas() {
  return (
    <>
      <a href={APP_STORE} className="p-tienda">
        <svg viewBox="0 0 384 512" fill="currentColor" aria-hidden="true">
          <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
        </svg>
        <span className="p-tienda-texto">
          <small>Descargar en</small>
          <strong>App Store</strong>
        </span>
      </a>
      <a href={PLAY_STORE} className="p-tienda">
        <svg viewBox="0 0 512 512" aria-hidden="true">
          <path fill="#00D9FF" d="M47.6 14.7C40.2 22.4 36 34.4 36 50v412c0 15.6 4.2 27.6 11.6 35.3L49.9 500l230.7-230.7v-5.4L49.9 33.1z" />
          <path fill="#FFD200" d="M357.4 346.2l-76.8-76.8v-5.4l76.9-76.9 1.7 1 91.1 51.8c26 14.8 26 39 0 53.8l-91.1 51.7z" />
          <path fill="#FF3A44" d="M359.2 345.2l-78.6-78.6L47.6 499.3c8.6 9.1 22.7 10.2 38.7 1.1z" />
          <path fill="#00C853" d="M359.2 167.9L86.3 12.6C70.3 3.5 56.2 4.6 47.6 13.7l233 232.9z" />
        </svg>
        <span className="p-tienda-texto">
          <small>Descargar en</small>
          <strong>Google Play</strong>
        </span>
      </a>
    </>
  );
}
