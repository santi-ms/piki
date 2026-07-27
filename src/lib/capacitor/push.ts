"use client";

// Client-only — never imported from server code.
// Inicializa las notificaciones push dentro de la app nativa (Android e iOS).
// Se puede llamar en cada apertura: es idempotente y sale enseguida cuando no
// corre como app nativa.
//
// Usa @capacitor-firebase/messaging y no @capacitor/push-notifications por una
// razón concreta: en iPhone el plugin de Capacitor entrega el token de APNs
// (el de Apple), pero nuestro servidor manda las notificaciones con
// firebase-admin, que necesita un token de Firebase. Los dos son strings y no
// hay forma de notar la diferencia hasta que la notificación no llega. Este
// plugin devuelve token de Firebase en las dos plataformas, así que el mismo
// código sirve para las dos y el servidor no cambia.

import { registerFcmTokenAction } from "@/lib/push/actions";

export async function initCapacitorPush(): Promise<void> {
  // Imports dinámicos para que el SDK de Capacitor y el de Firebase nunca
  // entren en el bundle del navegador: quedan en un chunk aparte que sólo se
  // descarga si esta función llega a ejecutarse, y sólo se ejecuta en nativo.
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return;

  const { FirebaseMessaging } = await import("@capacitor-firebase/messaging");

  // Limpia listeners de una sesión anterior.
  await FirebaseMessaging.removeAllListeners();

  const { receive } = await FirebaseMessaging.requestPermissions();
  if (receive !== "granted") return;

  const platform = Capacitor.getPlatform() === "ios" ? "ios" : "android";

  const save = async (token: string | null | undefined) => {
    if (!token) return;
    const result = await registerFcmTokenAction(token, platform);
    if ("error" in result) {
      console.error("[capacitor-push] no se pudo guardar el token", result.error);
    }
  };

  // El token puede rotar (reinstalación, restore de backup, limpieza de
  // Firebase), así que se escucha además de pedirlo una vez al arrancar.
  await FirebaseMessaging.addListener("tokenReceived", ({ token }) => {
    void save(token);
  });

  try {
    const { token } = await FirebaseMessaging.getToken();
    await save(token);
  } catch (err) {
    // En iOS esto falla si falta la llave de APNs en Firebase o el permiso de
    // push en la app. Se loguea y se sigue: no vale trabar el arranque.
    console.error("[capacitor-push] no se pudo obtener el token", err);
  }

  // Con la app abierta el sistema no muestra el banner solo; por ahora no
  // hacemos nada, igual que antes.
  await FirebaseMessaging.addListener("notificationReceived", () => {
    // no-op
  });

  // El usuario tocó la notificación: la llevamos a la pantalla del pedido.
  await FirebaseMessaging.addListener(
    "notificationActionPerformed",
    (event) => {
      const data = event.notification?.data as { url?: string } | undefined;
      if (data?.url) {
        // replace no, para que el botón de atrás siga funcionando normal.
        window.location.href = data.url;
      }
    },
  );
}
