import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ar.piki.app",
  appName: "Piki",
  // webDir is required by Capacitor CLI but unused when server.url is set.
  // We point the app at the live Vercel deployment so all server components,
  // server actions and auth keep working exactly as on the web.
  webDir: "public",
  server: {
    url: "https://piki.ar",
    cleartext: false,
    // androidScheme: "https" keeps the origin consistent so localStorage,
    // cookies and service-worker registrations all match the web origin.
    androidScheme: "https",
  },
  plugins: {
    PushNotifications: {
      // Show banner + play sound + update badge when app is in foreground.
      presentationOptions: ["badge", "sound", "alert"],
    },
    SplashScreen: {
      launchShowDuration: 0,
    },
    SocialLogin: {
      // Solo Google: Facebook/Twitter/Apple no se usan, se excluyen para no
      // sumar peso ni dependencias nativas de más. El webClientId real se
      // pasa en runtime (google-auth-button.tsx) desde
      // NEXT_PUBLIC_GOOGLE_CLIENT_ID — mismo client ID que ya usa la web.
      providers: {
        google: true,
        facebook: false,
        apple: false,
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
