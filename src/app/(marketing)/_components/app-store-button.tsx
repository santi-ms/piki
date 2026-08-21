/**
 * Botón de descarga de la app de iOS.
 *
 * La ficha del App Store queda fija acá, con NEXT_PUBLIC_APP_STORE_URL como
 * override por si alguna vez cambia el slug sin querer tocar código. Si
 * quedara sin URL el botón no se renderiza: un CTA muerto en la home es peor
 * que no tener CTA.
 *
 * El logo va inline y no desde icons.tsx a propósito — ese archivo es un
 * barrel de lucide, y el `Apple` de lucide es la fruta, no el logo de la
 * marca.
 */
const APP_STORE_URL =
  process.env.NEXT_PUBLIC_APP_STORE_URL ??
  "https://apps.apple.com/ar/app/piki-delivery-argentina/id6792893418";

export function AppStoreButton() {
  if (!APP_STORE_URL) return null;

  return (
    <a
      href={APP_STORE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="mt-3 w-full md:w-fit inline-flex items-center justify-center gap-3 bg-black text-white py-3 px-6 rounded-full shadow-card hover:bg-neutral-800 transition-colors"
    >
      <AppleLogo className="size-7 shrink-0" />
      {/* Mismo formato de placa que el botón de Google Play, para que se lean
          como un par. El renglón único anterior ("DESCARGAR PIKI EN IOS")
          entraba por 1px en un teléfono de 375px y se partía en uno de 360. */}
      <span className="flex flex-col items-start leading-tight">
        <span className="text-label-sm font-semibold opacity-75">
          DESCARGAR EN
        </span>
        <span className="text-body-md font-bold">App Store</span>
      </span>
    </a>
  );
}

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 384 512"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  );
}
