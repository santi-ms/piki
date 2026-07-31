// Pedir la ubicación del navegador, diciendo qué pasó cuando falla.
//
// Los cuatro lugares que la pedían tenían el mismo callback de error:
//
//   () => setLocating(false)
//
// O sea que si la persona negaba el permiso, si se vencía el tiempo, o si en
// iPhone ya había dicho que no antes —donde el cartel del sistema no vuelve a
// aparecer nunca más— el spinner se apagaba y no pasaba absolutamente nada. La
// persona tocaba de nuevo, tampoco pasaba nada, y terminaba mandando el pedido
// con el pin donde estaba: en el centro de la ciudad.
//
// Eso explica las 30 direcciones que quedaron guardadas sobre la plaza de
// Oberá entre junio y julio, antes de que el formulario empezara a bloquear
// el guardado sin punto marcado.

export type Ubicacion = { lat: number; lng: number };

export type ResultadoUbicacion =
  | { ok: true; coords: Ubicacion }
  | { ok: false; mensaje: string };

// `comoSeguir` es la salida alternativa que se le ofrece a la persona, y cambia
// según la pantalla: el cliente arrastra un pin, el comercio marca su local.
export function pedirUbicacion(
  comoSeguir = "Podés arrastrar el pin en el mapa.",
  timeoutMs = 8000,
): Promise<ResultadoUbicacion> {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve({
        ok: false,
        mensaje: `Tu navegador no puede darnos la ubicación. ${comoSeguir}`,
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          ok: true,
          coords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        }),
      (err) => {
        let mensaje: string;
        switch (err.code) {
          case err.PERMISSION_DENIED:
            // El caso más común y el más silencioso: en iOS, una vez que
            // dijiste que no, el sistema no vuelve a preguntar.
            mensaje = `No nos diste permiso para usar tu ubicación. ${comoSeguir} Si querés activarla, está en los ajustes de tu teléfono.`;
            break;
          case err.POSITION_UNAVAILABLE:
            mensaje = `No pudimos ubicarte. Fijate que tengas la ubicación prendida. ${comoSeguir}`;
            break;
          case err.TIMEOUT:
            mensaje = `Tardó demasiado en ubicarte. Probá de nuevo. ${comoSeguir}`;
            break;
          default:
            mensaje = `No pudimos ubicarte. ${comoSeguir}`;
        }
        resolve({ ok: false, mensaje });
      },
      { enableHighAccuracy: true, timeout: timeoutMs },
    );
  });
}
