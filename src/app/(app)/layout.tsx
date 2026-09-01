import Link from "next/link";
import { SideDrawer } from "@/components/layout/side-drawer";
import { BottomNav } from "@/components/layout/bottom-nav";
import { CartFab } from "@/components/layout/cart-fab";
import { CartOwnerGuard } from "@/components/cart-owner-guard";
import { AvisoSinConexion } from "@/components/aviso-sin-conexion";
import { CapacitorPushInit } from "@/components/capacitor-push-init";
import { AndroidAppBanner } from "@/components/android-app-banner";
import { shouldInviteToAndroidApp } from "@/lib/native-app";
import { RuletaViernesAviso } from "@/components/ruleta-viernes-aviso";
import { getEstadoRuleta } from "@/lib/ruleta-actions";
import { WelcomeScreen } from "@/components/welcome-screen";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { trabajaEnComercio } from "@/lib/owner-queries";
import { getActiveCitySlug } from "@/lib/city";
import { getCities } from "@/lib/queries";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ user, role }, citySlug, cities] = await Promise.all([
    getCurrentUserWithRole(),
    getActiveCitySlug(),
    getCities(),
  ]);
  const invitarAppAndroid = await shouldInviteToAndroidApp(user);

  // El día se mira acá antes de consultar nada: wheel_status es una RPC y
  // esto corre en cada pantalla de la app. Seis días de cada siete la
  // pregunta ya está contestada y no vale gastarle una llamada a la base.
  const esViernes =
    new Date().toLocaleDateString("en-US", {
      timeZone: "America/Argentina/Buenos_Aires",
      weekday: "short",
    }) === "Fri";
  const giroDeViernes =
    esViernes && user
      ? Boolean((await getEstadoRuleta()).viernes?.disponible)
      : false;
  // El empleado de un comercio sigue siendo "customer": el link al panel se lo
  // damos por el vínculo, no por el rol. Sólo se pregunta cuando el rol no
  // alcanza, así que a dueños, admins y visitantes no les cuesta una consulta.
  const isOwner =
    role === "business" ||
    (Boolean(user) && role === "customer" && (await trabajaEnComercio()));
  const isAdmin = role === "admin";
  const isRider = role === "rider";
  const ciudad = cities.find((c) => c.slug === citySlug);
  const cityName = ciudad?.name;
  const cityProvince = ciudad?.province;
  // La ruleta corre solo en las ciudades habilitadas. Sale de getCities(), que
  // ya viene cacheada, así que decidirlo acá no cuesta una consulta más — y en
  // las demás pantallas evita ofrecer una pestaña que no lleva a ningún lado.
  //
  // Sin ciudad elegida NO se muestra. Antes se asumía Oberá y se mostraba
  // igual, lo que estaba bien cuando Oberá era la única ciudad con ruleta y la
  // tenía prendida: al apagarla, esa suposición dejaba la pestaña colgada para
  // todo el que todavía no eligió dónde está.
  const conRuleta = Boolean(ciudad?.wheel_enabled);

  return (
    <div className="min-h-dvh flex flex-col md:flex-row bg-background">
      <CartOwnerGuard userId={user?.id ?? null} citySlug={citySlug} />
      {/* Inicia FCM push en la app Android (no-op en navegador) */}
      <CapacitorPushInit />
      {/* Invita a instalar la app de Play (ver shouldInviteToAndroidApp para
          a quién y por qué). */}
      <AndroidAppBanner enabled={invitarAppAndroid} />
      {/* Bienvenida one-time para clientes nuevos */}
      {role === "customer" && (
        <WelcomeScreen userName={user?.user_metadata?.full_name as string | undefined ?? null} />
      )}
      {/* Giro gratis de los viernes. Se muestra una vez por viernes y se
          apaga solo apenas la persona gira (lo decide wheel_status). */}
      <RuletaViernesAviso disponible={giroDeViernes} />
      <SideDrawer
        isOwner={isOwner}
        isAdmin={isAdmin}
        isRider={isRider}
        cityName={cityName}
        cityProvince={cityProvince}
        conRuleta={conRuleta}
      />
      {/* `clip` y no `hidden`: los dos recortan el desborde horizontal, que es
          para lo que estaba puesto, pero `hidden` en un eje obliga al navegador
          a tratar el otro como `auto` (regla del spec), así que <main> pasaba a
          ser un contenedor de scroll que nunca scrollea — y todo `position:
          sticky` de adentro dejaba de pegarse. Se llevaba puestas la barra
          naranja del inicio (top-bar) y el navegador de categorías de la carta
          de un comercio, que es el que permite saltar de rubro en un menú
          largo. `clip` recorta sin crear ese contenedor. */}
      <main className="flex-1 w-full pb-24 md:pb-12 overflow-x-clip flex flex-col">
        <div className="flex-1">{children}</div>
        <AppFooter />
      </main>
      <BottomNav conRuleta={conRuleta} />
      <CartFab />
      {/* Sin señal la app no decía nada y los toques simplemente no pasaban
          nada, que se lee como "se colgó". Piki se usa caminando y en moto. */}
      <AvisoSinConexion />
    </div>
  );
}

function AppFooter() {
  return (
    <footer className="mt-12 border-t border-outline-variant/40 px-6 py-6">
      <nav className="max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-label-md text-on-surface-variant">
        <Link href="/sobre" className="hover:text-on-surface transition-colors duration-150">
          Sobre Piki
        </Link>
        <Link href="/contacto" className="hover:text-on-surface transition-colors duration-150">
          Contacto
        </Link>
        <Link href="/legales/terminos" className="hover:text-on-surface transition-colors duration-150">
          Términos
        </Link>
        <Link href="/legales/privacidad" className="hover:text-on-surface transition-colors duration-150">
          Privacidad
        </Link>
        <Link href="/perfil/soporte" className="hover:text-on-surface transition-colors duration-150">
          Soporte
        </Link>
      </nav>
    </footer>
  );
}
