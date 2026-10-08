"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { MAPA } from "../../_noche/mapa";
import { consultaConMovimiento } from "../../_noche/movimiento";
import { Tiendas } from "../../_noche/tiendas";

/**
 * La primera pantalla: un pedido real cruzando Oberá mientras se baja.
 *
 * Las calles y el recorrido son reales, de OpenStreetMap (el camino lo calculó
 * OSRM sobre esas calles). El comercio no: La Burguesía es inventado, para que
 * la parte más vista del inicio no le haga publicidad a un comercio de Piki por
 * sobre los demás. Las horas son de ejemplo: cuentan el ritmo, no prometen un
 * tiempo.
 *
 * Funciona sin JavaScript y en celular: ahí se ve el mapa con el recorrido
 * completo y las cuatro etapas una debajo de la otra. La versión que se fija
 * en pantalla y avanza con el scroll se arma sólo en pantallas grandes y si la
 * persona no pidió reducir el movimiento.
 */

const KM = MAPA.recorridoKm.toLocaleString("es-AR");

const ETAPAS = [
  {
    hora: "21:04",
    titulo: "Pedís una Completa en La Burguesía.",
    texto: "La hamburguesa de la casa, sin moverte del sillón.",
  },
  {
    hora: "21:06",
    titulo: "La Burguesía la acepta y la empieza a hacer.",
    texto: "El comercio confirma tu pedido y te avisamos en el momento.",
  },
  {
    hora: "21:19",
    titulo: "La retira un repartidor de Oberá.",
    texto: `Cruza ${KM} km por las calles de siempre hasta tu casa.`,
  },
  {
    hora: "21:27",
    titulo: "Y llega a tu puerta.",
    texto: "Te avisamos en cada paso, hasta que te tocan el timbre.",
  },
] as const;

const ESTADOS = ["Pedido recibido", "En preparación", "En camino", "Entregado"];

// Momento del timeline (en sus unidades) en que arranca cada etapa. El ticket
// marca el estado a partir de acá, así que tienen que coincidir con las
// posiciones de abajo.
const INICIO_ETAPA = [0.6, 2.9, 5.6, 9.1];

// Dónde queda el local dentro de la mitad derecha de la pantalla cuando la
// cámara lo encuadra (apuntar(..., 0.68, 0.5)): de ahí se abre la foto.
const ABRE_EN = "at 36% 50%";

// Caja del recorrido, para encuadrarlo entero cuando sale la moto.
function cajaDe(d: string) {
  const n = (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i + 1 < n.length; i += 2) {
    minX = Math.min(minX, n[i]);
    maxX = Math.max(maxX, n[i]);
    minY = Math.min(minY, n[i + 1]);
    maxY = Math.max(maxY, n[i + 1]);
  }
  return { minX, maxX, minY, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}
const CAJA = cajaDe(MAPA.recorrido);

export function Recorrido() {
  const raiz = useRef<HTMLElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger, MotionPathPlugin);
    const root = raiz.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    mm.add(
      consultaConMovimiento("(min-width: 1024px)"),
      () => {
        root.classList.add("is-pinned");

        const q = gsap.utils.selector(root);
        const camara = q(".rc-camara")[0] as HTMLElement;
        const intro = q(".rc-intro")[0] as HTMLElement;
        const etapas = q(".rc-etapa") as HTMLElement[];
        const ticket = q(".rc-ticket")[0] as HTMLElement;
        const estados = q(".tk-estado") as HTMLElement[];
        const ruta = q(".rc-ruta")[0] as unknown as SVGPathElement;
        const moto = q(".rc-moto")[0] as unknown as SVGGElement;
        const destino = q(".rc-destino-onda")[0] as unknown as SVGCircleElement;
        const local = q(".rc-local")[0] as HTMLElement;

        // La "cámara" es el envoltorio del mapa: se mueve y se acerca con un
        // transform, que corre en la placa de video y no traba el scroll.
        // Para apuntarla a un punto del mapa hay que replicar el
        // object-fit: cover del mapa (escala c y márgenes ox/oy).
        const W = MAPA.ancho;
        const H = MAPA.alto;
        const encuadre = () => {
          const bw = root.clientWidth;
          const bh = root.clientHeight;
          const c = Math.max(bw / W, bh / H);
          return { bw, bh, c, ox: (bw - W * c) / 2, oy: (bh - H * c) / 2 };
        };
        const apuntar = (px: number, py: number, zoom: number, fx: number, fy: number) => {
          const { bw, bh, c, ox, oy } = encuadre();
          return { x: fx * bw - zoom * (ox + px * c), y: fy * bh - zoom * (oy + py * c) };
        };
        const zoomRecorrido = () => {
          const { bw, bh, c } = encuadre();
          return Math.min(
            (0.62 * bh) / ((CAJA.maxY - CAJA.minY) * c),
            (0.4 * bw) / ((CAJA.maxX - CAJA.minX) * c),
          );
        };

        const ZOOM_ORIGEN = 1.7;
        const largo = ruta.getTotalLength();
        gsap.set(camara, { transformOrigin: "0 0" });
        gsap.set(etapas, { autoAlpha: 0, y: 28 });
        gsap.set(ticket, { autoAlpha: 0, y: 28 });
        gsap.set(ruta, { strokeDasharray: largo, strokeDashoffset: largo });
        gsap.set(moto, { autoAlpha: 0 });
        gsap.set(destino, { transformOrigin: "50% 50%", transformBox: "fill-box" });
        gsap.set(local, { clipPath: `circle(0% ${ABRE_EN})` });

        let tl: gsap.core.Timeline | null = null;
        const marcarEstado = (progreso: number) => {
          if (!tl) return;
          const t = progreso * tl.duration();
          const actual = INICIO_ETAPA.filter((inicio) => t >= inicio).length;
          estados.forEach((li, i) => {
            li.classList.toggle("is-hecho", i < actual);
            li.classList.toggle("is-actual", i === actual - 1);
          });
        };

        tl = gsap.timeline({
          defaults: { ease: "power2.inOut" },
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: () => "+=" + window.innerHeight * 4.5,
            pin: true,
            scrub: 0.8,
            invalidateOnRefresh: true,
            onUpdate: (st) => marcarEstado(st.progress),
          },
        });

        tl.to(intro, { autoAlpha: 0, y: -40, duration: 0.8 }, 0)
          .to(
            camara,
            {
              x: () => apuntar(MAPA.origen.x, MAPA.origen.y, ZOOM_ORIGEN, 0.68, 0.5).x,
              y: () => apuntar(MAPA.origen.x, MAPA.origen.y, ZOOM_ORIGEN, 0.68, 0.5).y,
              scale: ZOOM_ORIGEN,
              duration: 1.3,
            },
            0,
          )
          .to(etapas[0], { autoAlpha: 1, y: 0, duration: 0.6 }, INICIO_ETAPA[0])
          .to(ticket, { autoAlpha: 1, y: 0, duration: 0.6 }, 0.8)
          .to(etapas[0], { autoAlpha: 0, y: -28, duration: 0.5 }, INICIO_ETAPA[1] - 0.3)
          .to(etapas[1], { autoAlpha: 1, y: 0, duration: 0.5 }, INICIO_ETAPA[1])
          // El local acepta: la foto de la entrada se abre desde su punto en
          // el mapa y se vuelve a cerrar ahí antes de que salga la moto.
          .to(local, { clipPath: `circle(125% ${ABRE_EN})`, duration: 0.9 }, INICIO_ETAPA[1] + 0.1)
          .to(local, { clipPath: `circle(0% ${ABRE_EN})`, ease: "power2.in", duration: 0.5 }, INICIO_ETAPA[2] - 0.6)
          .to(etapas[1], { autoAlpha: 0, y: -28, duration: 0.5 }, INICIO_ETAPA[2] - 0.3)
          .to(etapas[2], { autoAlpha: 1, y: 0, duration: 0.5 }, INICIO_ETAPA[2])
          .to(
            camara,
            {
              x: () => apuntar(CAJA.cx, CAJA.cy, zoomRecorrido(), 0.68, 0.52).x,
              y: () => apuntar(CAJA.cx, CAJA.cy, zoomRecorrido(), 0.68, 0.52).y,
              scale: () => zoomRecorrido(),
              duration: 1.2,
            },
            INICIO_ETAPA[2] - 0.2,
          )
          .set(moto, { autoAlpha: 1 }, INICIO_ETAPA[2] + 0.5)
          .to(ruta, { strokeDashoffset: 0, ease: "none", duration: 2.6 }, INICIO_ETAPA[2] + 0.5)
          .to(
            moto,
            {
              motionPath: { path: ruta, align: ruta, alignOrigin: [0.5, 0.5] },
              ease: "none",
              duration: 2.6,
            },
            INICIO_ETAPA[2] + 0.5,
          )
          .to(etapas[2], { autoAlpha: 0, y: -28, duration: 0.5 }, INICIO_ETAPA[3] - 0.3)
          .to(etapas[3], { autoAlpha: 1, y: 0, duration: 0.5 }, INICIO_ETAPA[3])
          .fromTo(
            destino,
            { scale: 1, autoAlpha: 0.9 },
            { scale: 2.6, autoAlpha: 0, ease: "power1.out", duration: 1 },
            INICIO_ETAPA[3],
          )
          // Pausa al final: la última etapa se queda en pantalla un rato antes
          // de soltar el scroll.
          .to({}, { duration: 1.2 });

        return () => root.classList.remove("is-pinned");
      },
    );

    return () => mm.revert();
  }, []);

  return (
    <section ref={raiz} className="rc" aria-label="Cómo llega un pedido">
      <div className="rc-mapa" aria-hidden="true">
        <div className="rc-camara">
          <Image
            src="/prototipo/obera-calles.svg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="rc-calles"
          />
          <svg
            className="rc-capa"
            viewBox={`0 0 ${MAPA.ancho} ${MAPA.alto}`}
            preserveAspectRatio="xMidYMid slice"
          >
            {MAPA.etiquetas.map((e) => (
              <text
                key={e.texto}
                className="rc-calle-nombre"
                x={e.x}
                y={e.y}
                transform={`rotate(${e.angulo} ${e.x} ${e.y})`}
                textAnchor="middle"
                dy="-6"
              >
                {e.texto}
              </text>
            ))}
            {MAPA.lugares.map((l) => (
              <text key={l.nombre} className="rc-lugar" x={l.x} y={l.y} textAnchor="middle">
                {l.nombre}
              </text>
            ))}
            {MAPA.comercios.map((c) => (
              <g key={c.nombre} className="rc-comercio">
                <circle cx={c.x} cy={c.y} r="4" />
                <text x={c.x + 9} y={c.y + 4}>
                  {c.nombre}
                </text>
              </g>
            ))}
            <path className="rc-ruta-guia" d={MAPA.recorrido} />
            <path className="rc-ruta" d={MAPA.recorrido} />
            <g className="rc-origen">
              <circle cx={MAPA.origen.x} cy={MAPA.origen.y} r="9" />
              <text x={MAPA.origen.x + 15} y={MAPA.origen.y + 5}>
                La Burguesía
              </text>
            </g>
            <g className="rc-destino">
              <circle
                className="rc-destino-onda"
                cx={MAPA.destino.x}
                cy={MAPA.destino.y}
                r="12"
              />
              <circle cx={MAPA.destino.x} cy={MAPA.destino.y} r="7" />
              <text x={MAPA.destino.x + 14} y={MAPA.destino.y + 5}>
                Tu casa
              </text>
            </g>
            <g className="rc-moto">
              <circle cx="0" cy="0" r="7" />
            </g>
          </svg>
        </div>
        <div className="rc-velo" />
      </div>

      {/* Sólo en la versión fija; en la otra la foto va dentro de su etapa. */}
      <div className="rc-local">
        <Image
          src="/prototipo/la-burguesia-frente.webp"
          alt="Entrada de La Burguesía, de noche"
          fill
          sizes="50vw"
        />
      </div>

      <div className="rc-intro">
        <h1 className="d rc-titulo">
          <span className="rc-linea">
            <span>De los locales</span>
          </span>
          <span className="rc-linea">
            <span>de Oberá</span>
          </span>
          <span className="rc-linea">
            <span>a tu puerta.</span>
          </span>
        </h1>
        <p className="rc-bajada">
          Comida, farmacia, súper y más, de comercios de acá y con repartidores
          de acá.
        </p>
        {/* Pedir desde la web o bajar la app, como en la home actual. "Sumá tu
            comercio" no va acá: está en el menú de arriba y tiene su propia
            sección más abajo, y cuatro botones juntos se pelean entre sí. */}
        <div className="rc-acciones">
          <Link href="/inicio" className="p-btn">
            Pedir ahora
          </Link>
          <Tiendas />
        </div>
        <p className="rc-pista">Seguí bajando: así viaja un pedido.</p>
      </div>

      <ol className="rc-etapas">
        {ETAPAS.map((e, i) => (
          <li key={e.hora} className="rc-etapa">
            <span className="rc-hora">{e.hora}</span>
            <h2 className="d rc-etapa-titulo">{e.titulo}</h2>
            <p>{e.texto}</p>
            {i === 1 && (
              <Image
                src="/prototipo/la-burguesia-frente.webp"
                alt="Entrada de La Burguesía, de noche"
                width={1086}
                height={1448}
                sizes="(min-width: 640px) 340px, 90vw"
                className="rc-local-chica"
              />
            )}
          </li>
        ))}
      </ol>

      <div className="rc-ticket">
        <div className="tk-cab">
          <Image
            src="/prototipo/la-burguesia-logo.webp"
            alt=""
            width={40}
            height={40}
            className="tk-logo"
          />
          <div>
            <strong>La Burguesía</strong>
            <span>Oberá · Pedido de ejemplo</span>
          </div>
        </div>
        <div className="tk-item">
          <Image
            src="/prototipo/la-burguesia-completa.webp"
            alt="Hamburguesa Completa"
            width={64}
            height={64}
            className="tk-foto"
          />
          <strong>1 × Completa</strong>
        </div>
        <ol className="tk-estados">
          {ESTADOS.map((s) => (
            <li key={s} className="tk-estado is-hecho">
              {s}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
