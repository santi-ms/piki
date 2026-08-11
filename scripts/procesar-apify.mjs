// Convierte la salida cruda del Actor de Google Maps de Apify al CSV de prospección de Piki.
//
//   node scripts/procesar-apify.mjs scraped/obera-gastronomia-crudo.json
//
// A partir de <ciudad>-<rubro>-crudo.json escribe:
//   <ciudad>-<rubro>-todos.csv         todos los lugares, clasificados por rubro
//   <ciudad>-<rubro>-con-telefono.csv  solo los que tienen teléfono usable
//   <ciudad>-<rubro>-clasificado.json  intermedio, es lo que come preparar-lista.mjs

import { readFile, writeFile } from 'node:fs/promises';
import { normalizarTelefono, AREAS_LOCALES } from './lib/telefono.mjs';

// Rubro según la categoría que asigna Google. La búsqueda que trajo el lugar es apenas
// una pista: buscar "supermercados" devuelve panaderías, heladerías y verdulerías.
const RUBRO_POR_CATEGORIA = [
  [/farmacia|medicamento/i, 'farmacia'],
  [/heladería|heladeria/i, 'heladeria'],
  [/panadería|panaderia|pastelería|pasteleria/i, 'panaderia'],
  [/bebidas alcohólicas|tienda de vinos|distribuidor de cerveza/i, 'bebidas'],
  // Las búsquedas de bebidas arrastran gastronomía; ya está cubierta en el barrido
  // aparte, pero conviene etiquetarla bien y no dejarla contada como vinoteca.
  // Google reparte la gastronomía en muchísimas etiquetas: además de "Restaurante" hay
  // "Pizza para llevar", "Bocatería", "Zona de restauración", "Pollería", "Snack bar"…
  // "pizz" (no "pizzería") para agarrar también "Pizza para llevar" y "Pizzería a domicilio".
  [/cafetería|comida a domicilio|restaurante|restauración|pizz|parrilla|hamburgues|bocatería|cervecería|pollería|rotiser|bar\b/i, 'gastronomia'],
  [/supermercado|autoservicio|mercado|mayorista|comestibles/i, 'supermercado'],
  [/kiosco|tienda de alimentación|tienda de alimentos|almacén|delicatessen|tienda general|frutería|carnicería/i, 'kiosco'],
];

// Fallback por búsqueda cuando Google no categorizó el lugar.
const RUBRO_POR_BUSQUEDA = {
  farmacias: 'farmacia',
  heladerías: 'heladeria',
  panaderías: 'panaderia',
  vinotecas: 'bebidas',
  'venta de bebidas': 'bebidas',
  'distribuidora de bebidas': 'bebidas',
  supermercados: 'supermercado',
  autoservicios: 'supermercado',
  kioscos: 'kiosco',
  maxikioscos: 'kiosco',
  despensas: 'kiosco',
  almacenes: 'kiosco',
  restaurantes: 'gastronomia',
  hamburgueserías: 'gastronomia',
  pizzerías: 'gastronomia',
  // Google le pone "Tienda de aves de corral" o directamente "Comercio" a las
  // pollerías, que para nosotros son comercios de comida como cualquier otro.
  pollerías: 'gastronomia',
  // "comida" queda afuera a propósito: es tan amplia que trae supermercados, kioscos,
  // carnicerías y verdulerías. Que decida la categoría de Google o el nombre.
};

// Categorías que la búsqueda arrastra pero no son comercios para Piki.
// Buscar "farmacias" arrastra obras sociales, locutorios y oficinas; buscar
// "panaderías" arrastra a los que venden las máquinas, no el pan; y buscar
// "parrillas" arrastra clubes, náuticos y costaneras, que tienen parrilla
// pero no venden comida a domicilio.
const RUIDO = /atracción turística|parque|oficina de gobierno|televisión por cable|materiales de construcción|tienda de ropa|herramientas|gasolinera|cosméticos|servicios médicos|^médico$|grupo médico|librería|instalación|oficinas de empresa|locutorio|proveedor de equipos|equipos para|club|hotel/i;

// Google categoriza mal seguido: "Farmacia El Aguila" quedó como Médico y el kiosco-librería
// como Librería. Si el nombre dice lo que es, le creemos al nombre por sobre la categoría.
const NOMBRE_RUBRO = [
  [/farmacia|farmac/i, 'farmacia'],
  [/helader|helados/i, 'heladeria'],
  [/panader|panific|confiter|pasteler/i, 'panaderia'],
  [/vinoteca|bebidas|drinks|cerveza/i, 'bebidas'],
  // "distribuidora" queda afuera a propósito: las hay de bebidas y de comestibles,
  // así que conviene dejar que decida la categoría de Google o la búsqueda de origen.
  [/supermercado|minimercado|autoservicio|mayorista/i, 'supermercado'],
  [/kiosco|kiosko|quiosco|maxikiosco|maxikiosko|despensa|almac[ée]n|minimarket/i, 'kiosco'],
  // Último, para no pisar los rubros de arriba: una "Panadería El Sanguche" es panadería.
  // Rescata lo que Google etiquetó mal (una hamburguesería quedó como "Comedor social").
  // "pancho" y "chipa" van acá porque Google les pone categorías insólitas:
  // un carrito de panchos quedó como "Bufé para fiestas infantiles" y una
  // chipería como "Tienda de congelados".
  [/burger|hamburgues|pizz|parrilla|rotiser|sangu[cs]h|sandwich|empanada|milanesa|panchos?\b|chiper[íi]a|chipa\b|comidas?\b/i, 'gastronomia'],
];

function clasificar(item) {
  const cat = item.categoryName || '';
  const porNombre = NOMBRE_RUBRO.find(([re]) => re.test(item.title || ''));
  if (RUIDO.test(cat)) {
    // El nombre manda: rescatamos lo que la categoría de Google mandó al descarte.
    return porNombre ? { rubro: porNombre[1], ruido: false } : { rubro: '', ruido: true };
  }
  for (const [re, rubro] of RUBRO_POR_CATEGORIA) {
    if (re.test(cat)) return { rubro, ruido: false };
  }
  if (porNombre) return { rubro: porNombre[1], ruido: false };
  return { rubro: RUBRO_POR_BUSQUEDA[item.searchString] || 'otro', ruido: false };
}

const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const COLS = [
  'nombre', 'rubro', 'categoria', 'busqueda', 'telefono', 'e164', 'whatsapp', 'waConfianza',
  'waLink', 'area', 'localArea', 'direccion', 'sitio', 'rating', 'reviews', 'estado', 'maps',
];

async function main() {
  const entrada = process.argv[2] || 'scraped/obera-gastronomia-crudo.json';
  // El "-crudo" es del archivo de entrada, no de lo que sale: se saca para que
  // los nombres queden <ciudad>-<rubro>-todos.csv y no ...-crudo-todos.csv.
  const base = entrada.replace(/(-crudo)?\.json$/, '');
  const crudos = JSON.parse(await readFile(entrada, 'utf8'));

  const filas = crudos.map((it) => {
    const tel = normalizarTelefono(it.phone);
    const { rubro, ruido } = clasificar(it);
    const estado = it.permanentlyClosed
      ? 'cerrado'
      : it.temporarilyClosed
        ? 'cerrado temporalmente'
        : ruido
          ? 'fuera de rubro'
          : 'activo';
    return {
      nombre: it.title,
      rubro,
      categoria: it.categoryName || '',
      busqueda: it.searchString,
      telefono: it.phone || '',
      ...tel,
      // Un teléfono de otra provincia casi siempre es un dato viejo o un dueño que no está acá.
      localArea: tel.area ? (AREAS_LOCALES.has(tel.area) ? 'si' : 'no') : '',
      direccion: it.address || '',
      sitio: it.website || '',
      rating: it.totalScore ?? '',
      reviews: it.reviewsCount ?? '',
      estado,
      // Los lugares cargados a mano (los que se buscan en el navegador cuando no
      // hay crédito de Apify) no traen cid, así que ahí se linkea por búsqueda.
      maps: it.cid
        ? `https://www.google.com/maps/?cid=${it.cid}`
        : `https://www.google.com/maps/search/${encodeURIComponent(`${it.title} ${it.address || ''}`)}`,
      esGastro: rubro === 'gastronomia', // lo que preparar-lista.mjs usa para filtrar
    };
  });

  filas.sort((a, b) => a.rubro.localeCompare(b.rubro, 'es') || a.nombre.localeCompare(b.nombre, 'es'));

  const csv = (rows) =>
    '﻿' + [COLS.join(','), ...rows.map((f) => COLS.map((c) => esc(f[c])).join(','))].join('\r\n');

  // Lista corta para salir a contactar: abiertos, del rubro, con teléfono usable.
  // Un móvil confirmado de otra provincia sigue siendo un buen contacto (suele ser el
  // celular del dueño), así que solo descartamos los fijos foráneos.
  const contactar = filas.filter(
    (f) => f.estado === 'activo' && f.e164 && (f.localArea === 'si' || f.waConfianza === 'alta'),
  );

  await writeFile(`${base}-todos.csv`, csv(filas), 'utf8'); // BOM para que Excel respete acentos
  await writeFile(`${base}-con-telefono.csv`, csv(contactar), 'utf8');
  await writeFile(`${base}-clasificado.json`, JSON.stringify(filas, null, 2), 'utf8');

  const porRubro = {};
  for (const f of filas) {
    if (f.estado !== 'activo') continue;
    porRubro[f.rubro] = (porRubro[f.rubro] || 0) + 1;
  }

  console.log(`${filas.length} lugares en total.`);
  console.log(`Activos y en rubro, por categoría:`);
  for (const [r, n] of Object.entries(porRubro).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${r.padEnd(14)} ${n}`);
  }
  const alta = contactar.filter((f) => f.waConfianza === 'alta').length;
  console.log(`\nPara contactar: ${contactar.length} con teléfono de la zona`);
  console.log(`  ${alta} móviles confirmados, ${contactar.length - alta} a verificar en WhatsApp`);
  console.log(`\n${base}-todos.csv`);
  console.log(`${base}-con-telefono.csv`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
