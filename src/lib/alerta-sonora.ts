// Sonido + vibración para avisar de algo que no puede pasar desapercibido:
// un pedido nuevo en el panel del comercio.
//
// POR QUÉ EXISTE: cuando la app está en primer plano, Firebase NO deja que el
// sistema muestre la notificación — se la entrega a la app. Ahí el `sound:
// "default"` que se manda desde el servidor no aplica, así que lo único que
// quedaba era un cartelito de 8 segundos en pantalla. El escenario real es un
// dueño con el teléfono en el mostrador, la cocina andando y ruido alrededor:
// si no mira justo, el pedido se autocancela a los 15 minutos.
//
// POR QUÉ NO UN MP3: no hay ninguno en el proyecto. `public/sw.js` referencia
// /notification-sound.mp3 pero ese archivo NUNCA existió, así que ese aviso ya
// venía mudo. Generar el tono con Web Audio no agrega un binario al repo, no
// suma una descarga, y no puede fallar por un 404.
//
// LÍMITES, para no prometer de más:
//   · navigator.vibrate no existe en iOS (ni en Safari ni dentro de la app).
//     En iPhone queda sólo el sonido.
//   · El navegador no deja sonar hasta que la persona haya tocado algo. Por eso
//     el contexto se destraba con el primer toque en la pantalla, que en el
//     panel siempre pasa antes de que entre un pedido.

let ctx: AudioContext | null = null;
let destrabado = false;

function obtenerContexto(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  try {
    ctx = new Ctor();
    return ctx;
  } catch {
    return null;
  }
}

/**
 * Se engancha al primer toque de la persona para dejar el audio habilitado.
 *
 * Llamarlo cuantas veces haga falta: sólo el primero hace algo.
 */
export function prepararAlerta(): void {
  if (destrabado || typeof window === "undefined") return;
  destrabado = true;
  const abrir = () => {
    const c = obtenerContexto();
    if (c && c.state === "suspended") void c.resume();
  };
  // `once` en los tres: alcanza con el primero que ocurra.
  window.addEventListener("pointerdown", abrir, { once: true });
  window.addEventListener("keydown", abrir, { once: true });
  window.addEventListener("touchstart", abrir, { once: true });
}

/**
 * Dos pitidos cortos y una vibración. Pensado para que se note con ruido
 * alrededor, sin llegar a ser una alarma.
 *
 * Nunca tira: si el navegador no deja sonar, se pierde el sonido pero la
 * vibración y el aviso en pantalla siguen.
 */
export function sonarAlerta(): void {
  if (typeof window === "undefined") return;

  if ("vibrate" in navigator) {
    try {
      navigator.vibrate([300, 120, 300]);
    } catch {
      // Algunos navegadores la declaran y después la rechazan.
    }
  }

  try {
    const c = obtenerContexto();
    if (!c) return;
    if (c.state === "suspended") void c.resume();

    // Dos notas: 880 Hz y 1174 Hz (La5 y Re6). Un intervalo de cuarta se
    // reconoce como "aviso" y no se confunde con el ringtone del teléfono.
    const notas = [
      { hz: 880, en: 0 },
      { hz: 1174, en: 0.18 },
    ];
    for (const { hz, en } of notas) {
      const osc = c.createOscillator();
      const vol = c.createGain();
      osc.type = "sine";
      osc.frequency.value = hz;
      const t0 = c.currentTime + en;
      // Rampa de entrada y salida: un tono que arranca y corta en seco suena a
      // click roto en el parlante del teléfono.
      vol.gain.setValueAtTime(0.0001, t0);
      vol.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
      vol.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      osc.connect(vol);
      vol.connect(c.destination);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    }
  } catch {
    // Sin audio, queda la vibración y el cartel en pantalla.
  }
}
