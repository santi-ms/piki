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

// Qué pasó al intentar registrar el dispositivo. Se devuelve en vez de sólo
// loguear porque en un teléfono nadie ve la consola: el interruptor de
// notificaciones lo muestra en pantalla, que es donde está la persona que
// puede hacer algo al respecto.
export type ResultadoPush =
  | { ok: true }
  | {
      ok: false;
      motivo: "no-nativo" | "sin-permiso" | "sin-token" | "no-guardado";
      detalle?: string;
    };

// Cuánto se espera el token de APNs antes de darse por vencido. En una red
// normal llega en uno o dos segundos; se da margen porque el costo de esperar
// de más es un spinner y el de esperar de menos es no registrar el teléfono.
const ESPERA_APNS_MS = 10_000;

// Estado de la sesión de la app. Existe porque CapacitorPushInit se monta en
// los cuatro layouts (app, comercio, admin y rider): cada vez que la persona
// cambia de sección el componente se vuelve a montar y, sin esto, se le pedía
// otro token a Firebase. Navegando un rato son cientos de pedidos, y Firebase
// termina frenando al dispositivo con "too many server requests" — un error
// que no distingue de una configuración rota, así que además de gastar de más
// mandaba a buscar el problema donde no estaba.
let tokenDeLaSesion: string | null = null;
let intentoEnCurso: Promise<ResultadoPush> | null = null;
let ultimoResultado: ResultadoPush | null = null;

/**
 * @param forzar Vuelve a preguntarle a Firebase aunque ya se haya intentado en
 * esta sesión. Lo usa el botón de "Activar notificaciones", que es un pedido
 * deliberado de la persona; los montajes automáticos nunca fuerzan.
 */
export async function initCapacitorPush(
  { forzar = false }: { forzar?: boolean } = {},
): Promise<ResultadoPush> {
  // Ya hay un token de esta sesión: sólo se vuelve a asociar al usuario actual
  // (esto pega contra nuestra base, no contra Firebase, y hace falta si se
  // cambió de cuenta sin cerrar la app).
  if (tokenDeLaSesion && !forzar) {
    const r = await guardarToken(tokenDeLaSesion);
    return r ? { ok: false, motivo: "no-guardado", detalle: r } : { ok: true };
  }
  // Un intento ya en vuelo: se comparte, no se largan dos en paralelo.
  if (intentoEnCurso && !forzar) return intentoEnCurso;
  // Ya falló en esta sesión: se devuelve el mismo motivo sin volver a pedir.
  // Reintentar en cada pantalla es justo lo que provoca el bloqueo.
  if (ultimoResultado && !ultimoResultado.ok && !forzar) return ultimoResultado;

  intentoEnCurso = pedirTokenAFirebase();
  try {
    ultimoResultado = await intentoEnCurso;
    return ultimoResultado;
  } finally {
    intentoEnCurso = null;
  }
}

// Guarda el token contra nuestra base. Devuelve el error, o null si salió bien.
async function guardarToken(token: string): Promise<string | null> {
  const { Capacitor } = await import("@capacitor/core");
  const platform = Capacitor.getPlatform() === "ios" ? "ios" : "android";
  const result = await registerFcmTokenAction(token, platform);
  if ("error" in result) {
    console.error("[capacitor-push] no se pudo guardar el token", result.error);
    return result.error ?? "error sin detalle";
  }
  return null;
}

async function pedirTokenAFirebase(): Promise<ResultadoPush> {
  // Imports dinámicos para que el SDK de Capacitor y el de Firebase nunca
  // entren en el bundle del navegador: quedan en un chunk aparte que sólo se
  // descarga si esta función llega a ejecutarse, y sólo se ejecuta en nativo.
  const { Capacitor } = await import("@capacitor/core");
  if (!Capacitor.isNativePlatform()) return { ok: false, motivo: "no-nativo" };

  const { FirebaseMessaging } = await import("@capacitor-firebase/messaging");

  // Limpia listeners de una sesión anterior.
  await FirebaseMessaging.removeAllListeners();

  // En iPhone hay que tener el token de APNs (el de Apple) ANTES de pedirle el
  // token a Firebase. Si se pide antes, la registración falla y —esto es lo
  // importante— el SDK marca el fallo como "no recuperable" y se pone en
  // backoff por 24 horas: a partir de ahí cualquier intento devuelve "Too many
  // server requests" sin siquiera salir a la red (backoffIntervalWaitError, en
  // FIRInstallationsErrorUtil.m). Ese mensaje parece un problema de cuota de
  // Firebase y no lo es: es el eco del primer fallo de la sesión.
  //
  // El backoff vive solo en memoria, así que cada arranque de la app lo
  // resetea. Por eso esperar horas nunca cambiaba nada: no había nada
  // venciéndose, era el mismo fallo repitiéndose en cada apertura.
  //
  // Se engancha el listener antes de pedir el permiso porque el registro con
  // Apple lo arranca el plugin al cargar, sin esperar al WebView: si el token
  // ya llegó, Capacitor lo tiene retenido (notifyListeners con
  // retainUntilConsumed) y lo entrega apenas hay a quién dárselo. Y ojo:
  // removeAllListeners borra los listeners pero NO los eventos retenidos, así
  // que la limpieza de arriba no lo pierde.
  const apns =
    Capacitor.getPlatform() === "ios"
      ? new Promise<boolean>((resolve) => {
          const reloj = setTimeout(() => resolve(false), ESPERA_APNS_MS);
          void FirebaseMessaging.addListener("apnsTokenReceived", () => {
            clearTimeout(reloj);
            resolve(true);
          });
        })
      : null;

  const { receive } = await FirebaseMessaging.requestPermissions();
  if (receive !== "granted") return { ok: false, motivo: "sin-permiso" };

  // Se espera, pero si no llega igual se intenta. Firebase hace swizzling del
  // AppDelegate (no está FirebaseAppDelegateProxyEnabled en el Info.plist), así
  // que puede quedarse el token de Apple sin que nuestro método corra: ahí el
  // evento no llega nunca y sin embargo Firebase tiene todo lo que necesita.
  // Cortar en ese caso sería frenar un camino que funciona.
  //
  // Antes esto cortaba, para no quemar la sesión con el backoff de 24hs. No
  // conviene: el backoff se resetea en cada arranque y el error de getToken()
  // es justamente el dato que falta. Nunca lo llegamos a ver — la única vez que
  // se probó con el AppDelegate arreglado, el mensaje ya era el eco de un
  // intento anterior.
  const apnsLlego = apns === null ? null : await apns;

  let errorAlGuardar: string | null = null;
  const save = async (token: string | null | undefined) => {
    if (!token) return;
    // Se recuerda para el resto de la sesión: los montajes siguientes lo
    // reutilizan en vez de volver a molestar a Firebase.
    tokenDeLaSesion = token;
    errorAlGuardar = await guardarToken(token);
  };

  // El token puede rotar (reinstalación, restore de backup, limpieza de
  // Firebase), así que se escucha además de pedirlo una vez al arrancar.
  await FirebaseMessaging.addListener("tokenReceived", ({ token }) => {
    void save(token);
  });

  let sinToken: string | null = null;
  try {
    const { token } = await FirebaseMessaging.getToken();
    if (!token) sinToken = "Firebase devolvió un token vacío.";
    await save(token);
  } catch (err) {
    // En iOS esto falla si falta la llave de APNs en Firebase o el permiso de
    // push en la app. Se guarda el motivo y se sigue: no vale trabar el
    // arranque, pero tampoco perderlo en una consola que nadie mira.
    //
    // Se anota además si el token de Apple había llegado o no. Los dos datos
    // juntos son los que dicen dónde está el problema: sin ellos, el mismo
    // mensaje puede venir de Apple o de Firebase y no hay forma de saber cuál.
    sinToken = err instanceof Error ? err.message : String(err);
    if (apnsLlego === false) sinToken += " (Apple tampoco devolvió su token.)";
    if (apnsLlego === true) sinToken += " (El token de Apple sí había llegado.)";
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

  if (sinToken) return { ok: false, motivo: "sin-token", detalle: sinToken };
  if (errorAlGuardar) {
    return { ok: false, motivo: "no-guardado", detalle: errorAlGuardar };
  }
  return { ok: true };
}
