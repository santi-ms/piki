import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ar.piki.app",
  appName: "Piki",
  // webDir is required by Capacitor CLI but unused when server.url is set.
  // We point the app at the live Vercel deployment so all server components,
  // server actions and auth keep working exactly as on the web.
  webDir: "public",
  server: {
    // IMPORTANTE: server.url debe ser SOLO el origen (sin path). Si se le
    // agrega una ruta (p.ej. /inicio), iOS deja de reconocer las navegaciones
    // como internas y las abre en Safari en vez del WebView. Para abrir la app
    // directo en el catálogo (evitando la landing con botones de registro, que
    // App Review rechazó por la guía 5.1.1) redirigimos a /inicio desde dentro
    // de la app nativa en la landing (ver NativeHomeRedirect), no acá.
    url: "https://piki.ar",
    cleartext: false,
    // androidScheme: "https" keeps the origin consistent so localStorage,
    // cookies and service-worker registrations all match the web origin.
    androidScheme: "https",
    // Como la app carga el sitio en vivo, un arranque sin red dejaba el
    // WebView en blanco: ni cartel, ni botón, ni forma de entender qué pasó.
    // Además de ser malo de usar, es motivo de rechazo por la guía 2.1 de App
    // Review, que prueba las apps con la red cortada. errorPath se sirve desde
    // webDir (public/), o sea del bundle local, así que aparece igual sin
    // conexión.
    errorPath: "offline.html",
  },
  plugins: {
    // Desactivados: estos plugins interceptan fetch/XHR para manejarlos con
    // código nativo, usando su propio cajón de cookies en vez del del
    // WebView. Eso hacía que la cookie de sesión de Supabase (@supabase/ssr)
    // quedara solo en memoria y se perdiera cada vez que se mataba el
    // proceso de la app — cualquier cuenta tenía que volver a iniciar sesión
    // en cada apertura. Sin esto, fetch/XHR usan el WebView normal, que sí
    // persiste cookies en disco igual que un navegador.
    CapacitorHttp: { enabled: false },
    CapacitorCookies: { enabled: false },
    PushNotifications: {
      // Show banner + play sound + update badge when app is in foreground.
      presentationOptions: ["badge", "sound", "alert"],
    },
    SplashScreen: {
      launchShowDuration: 0,
    },
    SocialLogin: {
      // Google + Apple. Apple es obligatorio en iOS (App Review guía 4.8: si
      // ofrecés login de terceros, tenés que ofrecer Sign in with Apple como
      // opción equivalente). En iOS el login de Apple es nativo y valida con
      // el Bundle ID; el botón solo se muestra en iOS (apple-auth-button.tsx).
      // Facebook/Twitter no se usan. Los Client IDs de Google se pasan en
      // runtime desde las env NEXT_PUBLIC_GOOGLE_* (ver social-login.ts).
      providers: {
        google: true,
        facebook: false,
        apple: true,
        twitter: false,
      },
    },
  },
  android: {
    // Allows the WebView to load mixed content in dev; production HTTPS only.
    allowMixedContent: false,
  },
};

export default config;
