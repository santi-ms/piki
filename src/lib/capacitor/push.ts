"use client";

// Client-only — never imported from server code.
// Initialises FCM push notifications when running inside the Capacitor
// Android app.  Safe to call on every app open: it's idempotent and
// exits immediately when not running as a native app.

import { registerFcmTokenAction } from "@/lib/push/actions";

export async function initCapacitorPush(): Promise<void> {
  // Dynamic imports so the Capacitor SDK is never bundled for the browser.
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return;

  const { PushNotifications } = await import("@capacitor/push-notifications");

  // Remove any leftover listeners from a previous session.
  await PushNotifications.removeAllListeners();

  // Ask for permission (Android 13+ requires explicit runtime permission).
  const { receive } = await PushNotifications.requestPermissions();
  if (receive !== "granted") return;

  // Trigger FCM registration.  The token comes back asynchronously via the
  // 'registration' event below.
  await PushNotifications.register();

  // ── Token received ────────────────────────────────────────────────────────
  PushNotifications.addListener("registration", async ({ value: token }) => {
    // Persist to Supabase so the server can send FCM messages to this device.
    const result = await registerFcmTokenAction(token);
    if ("error" in result) {
      console.error("[capacitor-push] token registration failed", result.error);
    }
  });

  // ── Registration error ────────────────────────────────────────────────────
  PushNotifications.addListener("registrationError", (err) => {
    console.error("[capacitor-push] registration error", err);
  });

  // ── Notification received while app is in foreground ──────────────────────
  // Capacitor shows it automatically (thanks to presentationOptions in config).
  // Nothing extra needed here, but we could add in-app banners later.
  PushNotifications.addListener("pushNotificationReceived", (_notification) => {
    // no-op: the system shows the notification banner via presentationOptions
  });

  // ── User tapped a notification ────────────────────────────────────────────
  PushNotifications.addListener(
    "pushNotificationActionPerformed",
    (action) => {
      const url: string | undefined = action.notification.data?.url;
      if (url) {
        // Use replace so the user can still go back normally.
        window.location.href = url;
      }
    },
  );
}
