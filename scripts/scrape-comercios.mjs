// Recolecta datos públicos de comercios desde Google Maps para prospección de Piki.
//
//   node scripts/scrape-comercios.mjs                          # gastronomía en Eldorado
//   node scripts/scrape-comercios.mjs --ciudad "Oberá, Misiones"
//   node scripts/scrape-comercios.mjs --rubro kioscos --headed
//
// Escribe scraped/<ciudad>-<rubro>.csv y .json (incremental: se puede cortar y retomar).

import { chromium } from 'playwright';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

const RUBROS = {
  gastronomia: [
    'restaurantes',
    'parrillas',
    'pizzerías',
    'hamburgueserías',
    'rotiserías',
    'sushi',
    'comida china',
    'empanadas',
    'heladerías',
    'cafeterías',
    'panaderías',
    'confiterías',
    'casas de comida',
    'bares',
    'cervecerías',
    'delivery de comida',
  ],
  kioscos: ['kioscos', 'maxikioscos', 'despensas', 'autoservicios', 'almacenes'],
  farmacias: ['farmacias', 'supermercados', 'verdulerías', 'carnicerías', 'dietéticas'],
  otros: ['forrajerías', 'pet shops', 'ferreterías', 'distribuidoras de bebidas', 'florerías', 'regalerías'],
};

function parseArgs(argv) {
  const args = { ciudad: 'Eldorado, Misiones', rubro: 'gastronomia', headed: false, concurrencia: 3 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--headed') args.headed = true;
    else if (a === '--ciudad') args.ciudad = argv[++i];
    else if (a === '--rubro') args.rubro = argv[++i];
    else if (a === '--concurrencia') args.concurrencia = Number(argv[++i]);
    else if (a === '--solo') args.solo = argv[++i]; // una sola búsqueda, para probar
    else if (a === '--refresh') args.refresh = true; // ignorar la caché de links
  }
  return args;
}

const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// El código de área de Misiones tiene 4 dígitos (3751 Eldorado, 3755 Oberá, 3772 Paso de los Libres).
// Para WhatsApp los móviles argentinos van como +549<area><número>, sin el 15.
const VACIO = { e164: '', whatsapp: '', waLink: '', waConfianza: '', area: '' };

// Todo número nacional argentino es área + abonado = 10 dígitos. El "15" que se intercala
// entre ambos marca móvil, pero Google lo omite más o menos la mitad de las veces, así que
// su ausencia NO prueba que sea fijo. Devolvemos esa incertidumbre en `waConfianza`.
function normalizarTelefono(raw) {
  if (!raw) return { ...VACIO };
  const teniaNueve = /^\+?54\s*9\s*\d/.test(raw.trim()) && raw.replace(/\D/g, '').length >= 12;
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('54')) d = d.slice(2);
  if (d.startsWith('9')) d = d.slice(1);
  d = d.replace(/^0/, '');

  // Códigos de área de 2 (11), 3 (376, 351…) o 4 (3751, 3755…) dígitos.
  let conQuince = false;
  if (d.length === 12) {
    for (const n of [4, 3, 2]) {
      if (d.slice(n, n + 2) === '15') {
        d = d.slice(0, n) + d.slice(n + 2);
        conQuince = true;
        break;
      }
    }
  }
  if (d.length !== 10) return { ...VACIO };

  const area = [4, 3, 2].find((n) => AREAS.has(d.slice(0, n))) ?? 0;
  const esMovilSeguro = conQuince || teniaNueve;
  return {
    e164: `+54${d}`,
    whatsapp: `+549${d}`,
    waLink: `https://wa.me/549${d}`,
    // "alta" = Google lo listó como móvil. "media" = no se puede saber; el link puede no existir.
    waConfianza: esMovilSeguro ? 'alta' : 'media',
    area: area ? d.slice(0, area) : '',
  };
}

// Códigos de área relevantes: Misiones + los grandes centros, para detectar números foráneos.
const AREAS = new Set([
  '3751', '3755', '3757', '3758', '3743', '3772', '3764', '376', // Misiones y NEA
  '11', '221', '223', '261', '264', '299', '341', '351', '381', '387', '388',
]);

const GASTRO = /restaurant|parrilla|pizz|hamburgu|rotiser|sushi|comida|empanada|helad|caf[eé]|panader|confiter|pastel|torta|churr|bar\b|cervecer|pub|bufet|buffet|desayun|postre|s[áa]ndwich|sandwich|lomit|pastas|chino|comedor|asador|picada|delivery|take ?away|food|resto/i;

async function recolectarLinks(page, query, ciudad) {
  const url = `https://www.google.com/maps/search/${encodeURIComponent(`${query} en ${ciudad}`)}?hl=es-419&gl=ar`;
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });

  // Banner de consentimiento: elegimos siempre la opción que rechaza lo no esencial.
  const rechazar = page.getByRole('button', { name: /rechazar todo|reject all/i }).first();
  const hayBanner = await rechazar.waitFor({ state: 'visible', timeout: 4000 }).then(() => true, () => false);
  if (hayBanner) {
    await rechazar.click().catch(() => {});
    await page.waitForLoadState('domcontentloaded').catch(() => {});
  }

  const feed = page.locator('div[role="feed"]');
  const hayFeed = await feed.waitFor({ state: 'visible', timeout: 20_000 }).then(() => true, () => false);
  if (!hayFeed) {
    // Búsqueda con un único resultado: Maps abre la ficha directamente.
    return page.url().includes('/maps/place/') ? [page.url()] : [];
  }

  let previos = 0;
  let estancado = 0;
  while (estancado < 3) {
    await feed.evaluate((el) => el.scrollBy(0, el.scrollHeight));
    await sleep(1800);
    const actuales = await page.locator('div[role="feed"] a[href*="/maps/place/"]').count();
    const fin = await page.getByText(/llegaste al final de la lista|you've reached the end/i).count();
    if (fin > 0) break;
    estancado = actuales > previos ? 0 : estancado + 1;
    previos = actuales;
  }

  return page.$$eval('div[role="feed"] a[href*="/maps/place/"]', (as) => as.map((a) => a.href));
}

async function extraerFicha(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 });
  await page.locator('h1').first().waitFor({ timeout: 30_000 });
  await sleep(600);

  return page.evaluate(() => {
    const txt = (sel) => document.querySelector(sel)?.textContent?.trim() || '';
    const aria = (sel) => document.querySelector(sel)?.getAttribute('aria-label')?.trim() || '';

    const telBtn = document.querySelector('[data-item-id^="phone:tel:"]');
    const telefono = telBtn ? telBtn.getAttribute('data-item-id').replace('phone:tel:', '') : '';

    const direccion = aria('[data-item-id="address"]').replace(/^Dirección:\s*/i, '');
    const sitio = document.querySelector('[data-item-id="authority"]')?.getAttribute('href') || '';

    const ratingTxt = txt('div.F7nice span[aria-hidden="true"]');
    const reviewsTxt = aria('div.F7nice button[aria-label*="reseña"], div.F7nice button[aria-label*="review"]');

    // Horarios: el aria-label del bloque resume el estado actual.
    const horarios = aria('[jsaction*="openhours"]') || '';

    return {
      nombre: txt('h1'),
      categoria: txt('button[jsaction*="category"]'),
      telefono,
      direccion,
      sitio,
      rating: ratingTxt.replace(',', '.'),
      reviews: (reviewsTxt.match(/[\d.]+/) || [''])[0].replace(/\./g, ''),
      horarios,
      maps: location.href.split('?')[0],
    };
  });
}

// Identidad estable del lugar: el CID/feature id que Maps mete en la URL.
function claveDe(url) {
  const m = url.match(/!1s([^!?]+)/) || url.match(/place\/([^/]+)/);
  return m ? m[1] : url;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const queries = args.solo ? [args.solo] : RUBROS[args.rubro];
  if (!queries) {
    console.error(`Rubro desconocido "${args.rubro}". Opciones: ${Object.keys(RUBROS).join(', ')}`);
    process.exit(1);
  }

  const outDir = path.resolve('scraped');
  await mkdir(outDir, { recursive: true });
  const base = path.join(outDir, `${slug(args.ciudad)}-${args.rubro}`);

  // Retomar una corrida anterior si existe.
  const resultados = new Map();
  try {
    // Re-normalizamos al cargar para que los arreglos de formato alcancen a lo ya scrapeado.
    for (const r of JSON.parse(await readFile(`${base}.json`, 'utf8'))) {
      resultados.set(r.clave, { ...r, ...normalizarTelefono(r.telefono), esGastro: GASTRO.test(r.categoria) });
    }
    console.log(`Retomando: ${resultados.size} fichas ya guardadas.`);
  } catch {}

  const browser = await chromium.launch({ headless: !args.headed });
  const ctx = await browser.newContext({
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    viewport: { width: 1280, height: 900 },
  });

  const guardar = async () => {
    const filas = [...resultados.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    await writeFile(`${base}.json`, JSON.stringify(filas, null, 2), 'utf8');
    const cols = [
      'nombre', 'categoria', 'esGastro', 'busqueda', 'telefono', 'e164', 'whatsapp',
      'waConfianza', 'waLink', 'area', 'direccion', 'sitio', 'rating', 'reviews', 'horarios', 'maps',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const csv = [cols.join(','), ...filas.map((f) => cols.map((c) => esc(f[c])).join(','))].join('\r\n');
    await writeFile(`${base}.csv`, '\uFEFF' + csv, 'utf8'); // BOM para que Excel respete acentos
  };

  try {
    // 1) Barrer los listados y juntar URLs únicas. El barrido tarda varios minutos,
    //    así que lo cacheamos: los reintentos van directo a abrir fichas.
    const cacheLinks = `${base}-links.json`;
    let descubiertos = new Map();
    if (!args.refresh) {
      try {
        descubiertos = new Map(JSON.parse(await readFile(cacheLinks, 'utf8')));
        console.log(`Usando caché de links: ${descubiertos.size} lugares (--refresh para rehacer el barrido).`);
      } catch {}
    }

    if (!descubiertos.size) {
      const buscador = await ctx.newPage();
      for (const q of queries) {
        process.stdout.write(`Buscando "${q}"... `);
        const links = await recolectarLinks(buscador, q, args.ciudad).catch((e) => {
          console.log(`error: ${e.message}`);
          return [];
        });
        let nuevos = 0;
        for (const l of links) {
          const k = claveDe(l);
          if (descubiertos.has(k)) continue;
          descubiertos.set(k, { url: l, busqueda: q });
          nuevos++;
        }
        console.log(`${links.length} resultados (${nuevos} nuevos)`);
        await sleep(1200);
      }
      await buscador.close();
      await writeFile(cacheLinks, JSON.stringify([...descubiertos], null, 2), 'utf8');
    }

    const pendientes = new Map([...descubiertos].filter(([k]) => !resultados.has(k)));

    console.log(`\n${pendientes.size} fichas por abrir.\n`);

    // 2) Abrir cada ficha con unas pocas pestañas en paralelo.
    const cola = [...pendientes.entries()].map(([clave, v]) => [clave, { ...v, intentos: 0 }]);
    const total = cola.length;
    let hechos = 0;
    let fallidos = 0;
    const worker = async () => {
      let page = await ctx.newPage();
      let navegaciones = 0;
      while (cola.length) {
        const [clave, item] = cola.shift();
        // La pestaña se degrada tras muchas navegaciones seguidas y empieza a dar timeout: la reciclamos.
        if (navegaciones >= 40) {
          await page.close().catch(() => {});
          page = await ctx.newPage();
          navegaciones = 0;
        }
        navegaciones++;
        try {
          const ficha = await extraerFicha(page, item.url);
          const tel = normalizarTelefono(ficha.telefono);
          resultados.set(clave, {
            clave, busqueda: item.busqueda, ...ficha, ...tel, esGastro: GASTRO.test(ficha.categoria),
          });
          hechos++;
          if (hechos % 10 === 0) await guardar();
          console.log(`[${hechos}/${total}] ${ficha.nombre} — ${ficha.telefono || 'sin teléfono'}`);
        } catch (e) {
          if (item.intentos < 2) {
            cola.push([clave, { ...item, intentos: item.intentos + 1 }]); // al final de la cola
            await page.close().catch(() => {});
            page = await ctx.newPage();
            navegaciones = 0;
            await sleep(3000);
          } else {
            fallidos++;
            console.log(`[!] descartado ${item.url.slice(0, 60)}: ${e.message.split('\n')[0]}`);
          }
        }
        await sleep(500 + Math.random() * 700);
      }
      await page.close().catch(() => {});
    };
    await Promise.all(Array.from({ length: args.concurrencia }, worker));
  } finally {
    await guardar();
    await browser.close();
  }

  const filas = [...resultados.values()];
  const conTel = filas.filter((f) => f.e164);
  const alta = conTel.filter((f) => f.waConfianza === 'alta').length;
  console.log(`\nListo: ${filas.length} comercios, ${conTel.length} con teléfono (${alta} móviles confirmados, ${conTel.length - alta} a verificar).`);
  console.log(`${base}.csv`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
