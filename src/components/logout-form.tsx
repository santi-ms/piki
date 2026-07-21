"use client";

import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { logoutAction } from "@/app/(auth)/actions";

export function LogoutForm({
  className,
  style,
  children,
}: {
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  async function handleLogout() {
    // Cerrar sesión en Supabase no cierra la sesión nativa de Google en el
    // dispositivo. Sin esto, GIDSignIn en iOS restaura la sesión cacheada en
    // el próximo login ("restorePreviousSignIn") en vez de pedir elegir
    // cuenta de nuevo, y el ID token resultante trae un nonce viejo que ya
    // no coincide con el que la app generó para este intento — "Nonces
    // mismatch" al volver a entrar con Google después de cerrar sesión.
    if (Capacitor.isNativePlatform()) {
      try {
        await SocialLogin.logout({ provider: "google" });
      } catch (err) {
        console.error("[logout] SocialLogin.logout falló:", err);
      }
    }
    await logoutAction();
  }

  return (
    <form action={handleLogout} className={className} style={style}>
      {children}
    </form>
  );
}
