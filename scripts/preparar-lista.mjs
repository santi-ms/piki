// Depura el scrapeo y deja la lista de contacto final, con el mensaje de WhatsApp
// ya armado. Es el único archivo que se usa para salir a contactar.
//
//   node scripts/preparar-lista.mjs scraped/obera-gastronomia-clasificado.json --area 3755 --ciudad Oberá
//
// Escribe <ciudad>-<rubro>-CONTACTAR.csv (en mayúscula para que se distinga de
// un vistazo del resto de los archivos de la carpeta).
//
// Por defecto: solo gastronómicos, solo del área indicada, sin teléfonos repetidos,
// ordenados por reseñas (los más establecidos primero). Con --todos, todos los rubros.

import { readFile, writeFile } from 'node:fs/promises';

const argv = process.argv.slice(2);
const entrada = argv.find((a) => a.endsWith('.json')) || './scraped/eldorado-misiones-gastronomia.json';
const area = argv.includes('--area') ? argv[argv.indexOf('--area') + 1] : '3751';
const ciudad = argv.includes('--ciudad') ? argv[argv.indexOf('--ciudad') + 1] : 'Eldorado';
const todos = argv.includes('--todos'); // no filtrar por rubro
// Rubros a incluir, separados por coma: --rubros gastronomia,heladeria,panaderia
// Sin el flag va sólo gastronomía, que es el caso más frecuente. Existe porque
// "gastronomía" es más ancho que lo que el clasificador llama así: para una app
// de delivery una heladería o una panadería son tan repartibles como una pizzería.
const rubros = argv.includes('--rubros')
  ? new Set(argv[argv.indexOf('--rubros') + 1].split(',').map((r) => r.trim()))
  : null;
// Ciudad donde Piki todavía no arrancó: cambia el mensaje (ver mensajeDe).
const prelanzamiento = argv.includes('--prelanzamiento');
// Días sin comisión al abrir una ciudad. Sólo se anuncia en prelanzamiento y
// tiene que coincidir con launch_commission_days de esa ciudad en la base
// (migración 119): si acá dice 30 y allá 15, el mensaje promete de más.
const diasSinComision = argv.includes('--sin-comision')
  ? argv[argv.indexOf('--sin-comision') + 1]
  : null;
// Instagram de la ciudad, que va como firma al final. Cambia por ciudad
// (@piki.eldo para Eldorado), así que se pasa por parámetro.
const instagram = argv.includes('--instagram') ? argv[argv.indexOf('--instagram') + 1] : null;

const datos = JSON.parse(await readFile(entrada, 'utf8'));

const vistos = new Set();
const lista = datos
  .filter((x) => x.e164)
  // Los que Google da por cerrados definitivamente no van: el número ya no es
  // de nadie o atiende alguien que cerró hace años. Los cerrados TEMPORALMENTE
  // sí van; suelen ser vacaciones o un dato viejo de Google.
  .filter((x) => x.estado !== 'cerrado')
  .filter((x) => todos || (rubros ? rubros.has(x.rubro) : x.esGastro))
  .filter((x) => !area || x.area === area)
  .filter((x) => {
    if (vistos.has(x.e164)) return false; // mismo número en dos fichas = una sola conversación
    vistos.add(x.e164);
    return true;
  })
  // Primero los que tienen móvil confirmado, después por rating: los mejor puntuados
  // son los que más conviene tener en la app desde el arranque.
  .sort((a, b) => {
    if ((a.waConfianza === 'alta') !== (b.waConfianza === 'alta')) return a.waConfianza === 'alta' ? -1 : 1;
    return (Number(b.rating) || 0) - (Number(a.rating) || 0);
  });

// Primer mensaje. Sin links: los links en mensajes no solicitados disparan
// reportes. Termina en pregunta, si no nadie sabe qué se espera de él.
//
// NO lleva el nombre del comercio pegado en el saludo. El nombre que trae Google
// viene tal cual ficha —«Kiosco "La Canchita" 24hs»— y un saludo así delata el
// envío masivo en el primer renglón. WhatsApp ya les muestra a quién le hablan.
//
// Son dos textos y no uno con la ciudad cambiada. Donde Piki todavía no arrancó
// no se puede decir "la app de Delivery local de X": el comercio se baja la app,
// no puede pedir nada y se quema la primera impresión. Ahí Oberá es la prueba de
// que funciona y lo que ya hay en su ciudad es el argumento.
// Oberá es la ciudad de referencia: es la única con operación real, así que es
// la prueba de que la app funciona. Van por lo bajo a propósito.
// Lo que hay hoy en la operación. Van por lo bajo a propósito: al 11/08/2026
// son 1.114 usuarios registrados y 23 comercios (18 activos). Se habla de la
// provincia y no de Oberá porque a un correntino "Oberá" no le dice nada,
// y "Misiones" ubica igual de bien sin sonar a pueblo.
const PIKI_REGION = 'Misiones';
const PIKI_USUARIOS = 1000;
const PIKI_COMERCIOS = 20;

const mensajeDe = () => {
  const cabecera = prelanzamiento
    ? `¡Hola! 👋 Te escribo de Piki, la app de delivery local que ya está ` +
      `funcionando en ${PIKI_REGION} con más de ${PIKI_USUARIOS} usuarios y ` +
      `${PIKI_COMERCIOS} comercios adheridos.\n\n` +
      `Ahora estamos por lanzar en ${ciudad}.\n` +
      `Queremos invitarte a que tu comercio sea de los primeros en sumarse en la zona!`
    : `¡Hola! 👋 Te escribo de Piki, la app de delivery local que ya está ` +
      `funcionando en ${ciudad} con más de ${PIKI_USUARIOS} usuarios y ` +
      `${PIKI_COMERCIOS} comercios adheridos.\n\n` +
      `Queremos invitarte a que tu comercio se sume!`;

  // El renglón de la comisión bonificada va último en la lista a propósito: es
  // el argumento más fuerte y el que conviene que quede fresco antes del cierre.
  const sinComision = diasSinComision
    ? `🎁 0% de comisión los primeros ${diasSinComision} días desde que lanzamos ` +
      `en ${ciudad} para todos los comercios registrados antes del lanzamiento.\n`
    : '';

  return (
    `${cabecera}\n\n` +
    `¿Qué te da Piki?\n\n` +
    `📲 App para IOS y para Android\n` +
    `🛵 Repartidores propios — no necesitás tener tu propio delivery, nosotros ponemos el rider.\n` +
    `👨🏻‍💻Panel simple desde el celular para manejar tus pedidos, con avisos en tiempo real cuando entra uno.\n` +
    `💳 Cobrás por Mercado Pago / Efectivo, todo integrado.\n` +
    sinComision +
    `\n¿Te interesa? Contame y te paso toda la info para registrarte 🧡` +
    (instagram ? `\n\n${instagram}` : '')
  );
};

for (const c of lista) {
  c.mensaje = mensajeDe();
  // Va envuelto en =HYPERLINK() porque el link con el mensaje adentro pasa los
  // 1100 caracteres y ni Sheets ni Excel auto-linkean URLs tan largas: quedaba
  // como texto plano y había que copiarlo a mano.
  //
  // Con un solo argumento a propósito: =HYPERLINK("url";"texto") usa coma o
  // punto y coma según el idioma de la planilla, y en configuración argentina
  // la versión con coma da error. Con un argumento no hay separador que falle.
  const url = `${c.waLink}?text=${encodeURIComponent(c.mensaje)}`;
  c.waLinkMensaje = `=HYPERLINK("${url}")`;
  c.estado = ''; // para ir marcando: enviado / respondió / no interesa
}

const cols = ['estado', 'nombre', 'categoria', 'whatsapp', 'waConfianza', 'waLinkMensaje', 'mensaje', 'telefono', 'direccion', 'rating', 'sitio', 'maps'];
const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const csv = [cols.join(','), ...lista.map((f) => cols.map((c) => esc(f[c])).join(','))].join('\r\n');

// Se saca el "-clasificado" del archivo de entrada para no arrastrarlo al nombre
// final: queda obera-gastronomia-CONTACTAR.csv, no ...-clasificado-contactar.csv.
const salida = entrada.replace(/(-clasificado)?\.json$/, '-CONTACTAR.csv');
await writeFile(salida, '﻿' + csv, 'utf8');

const alta = lista.filter((x) => x.waConfianza === 'alta').length;
console.log(`${lista.length} comercios para contactar (${alta} con móvil confirmado, ${lista.length - alta} a verificar).`);
console.log(`Descartados: ${datos.length - lista.length} (sin teléfono, fuera de rubro, fuera del área ${area}, o repetidos).`);
console.log(salida);
