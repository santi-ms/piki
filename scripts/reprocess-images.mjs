// Reprocesa las imágenes YA subidas a Supabase Storage para bajar el egress:
// las baja una vez, las achica + reencoda a WebP, y las vuelve a subir a la
// MISMA ruta (no cambian las URLs, no hay que tocar la base) con un
// Cache-Control de 1 año. Así pesan menos y el cliente que ya las vio no las
// vuelve a descargar.
//
// Alcance: solo las imágenes de cara al cliente (portadas y logos de
// comercios + fotos de productos). No toca documentos de riders ni avatares.
//
// Uso:
//   node scripts/reprocess-images.mjs --dry     (solo muestra cuánto ahorraría)
//   node scripts/reprocess-images.mjs           (aplica los cambios)
//
// Necesita en el entorno (o en .env.local):
//   NEXT_PUBLIC_SUPABASE_URL       (si falta, usa el proyecto de piki)
//   SUPABASE_SERVICE_ROLE_KEY      (obligatoria — está en Vercel → Settings → Env)

import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import fs from "node:fs";

// ── Carga simple de .env.local (sin dependencias) ──────────────────────────
function loadEnvLocal() {
  try {
    const txt = fs.readFileSync(".env.local", "utf8");
    for (const line of txt.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      const key = m[1];
      let val = m[2].trim().replace(/^["']|["']$/g, "");
      if (!(key in process.env)) process.env[key] = val;
    }
  } catch {
    /* no hay .env.local, se usan las variables del entorno */
  }
}
loadEnvLocal();

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://kjirlfboewawadjgwavm.supabase.co";
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SERVICE_KEY) {
  console.error(
    "\n✗ Falta SUPABASE_SERVICE_ROLE_KEY.\n" +
      "  Agregala a .env.local (está en Vercel → Settings → Environment Variables)\n" +
      "  o pasala inline:  SUPABASE_SERVICE_ROLE_KEY=xxxx node scripts/reprocess-images.mjs\n",
  );
  process.exit(1);
}

const DRY = process.argv.includes("--dry");
const MAX_DIM = 1280; // mismo tope que el uploader del cliente
const QUALITY = 80;
const CONCURRENCY = 4;

const supa = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Deriva { bucket, path } de una URL pública de Storage. Devuelve null si la
// URL no es de Supabase Storage (ej: avatares de Google) → se saltea.
function parseStorageUrl(u) {
  if (!u) return null;
  const m = u.match(/\/storage\/v1\/object\/public\/([^/]+)\/(.+)$/);
  if (!m) return null;
  return { bucket: m[1], path: decodeURIComponent(m[2].split("?")[0]) };
}

function mimeFromExt(ext) {
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  return undefined; // que Supabase infiera por la extensión
}

// ── Junta todas las URLs de imágenes de cara al cliente ────────────────────
async function collectUrls() {
  const urls = new Set();

  const { data: biz, error: bErr } = await supa
    .from("businesses")
    .select("cover_url, logo_url");
  if (bErr) throw bErr;
  for (const b of biz ?? []) {
    if (b.cover_url) urls.add(b.cover_url);
    if (b.logo_url) urls.add(b.logo_url);
  }

  // Productos paginados por si hay muchos.
  const PAGE = 1000;
  for (let from = 0; ; from += PAGE) {
    const { data: prods, error: pErr } = await supa
      .from("products")
      .select("image_url")
      .not("image_url", "is", null)
      .range(from, from + PAGE - 1);
    if (pErr) throw pErr;
    if (!prods || prods.length === 0) break;
    for (const p of prods) if (p.image_url) urls.add(p.image_url);
    if (prods.length < PAGE) break;
  }

  return [...urls];
}

async function processOne(url) {
  const parsed = parseStorageUrl(url);
  if (!parsed) return { status: "skip-externa", url };
  const { bucket, path } = parsed;
  const ext = (path.split(".").pop() || "").toLowerCase();
  if (ext === "svg" || ext === "gif") return { status: "skip-vector", url };

  const { data: blob, error: dErr } = await supa.storage
    .from(bucket)
    .download(path);
  if (dErr || !blob) return { status: "error-bajada", url, err: dErr?.message };
  const input = Buffer.from(await blob.arrayBuffer());

  let webp;
  try {
    webp = await sharp(input, { failOn: "none" })
      .rotate() // respeta la orientación EXIF (fotos de celular)
      .resize({ width: MAX_DIM, height: MAX_DIM, fit: "inside", withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toBuffer();
  } catch (e) {
    return { status: "error-encode", url, err: String(e) };
  }

  // Si el WebP no es más liviano (imagen ya optimizada), subimos el original
  // igual para dejarle el Cache-Control de 1 año, sin agrandarla.
  const useWebp = webp.length < input.length;
  const body = useWebp ? webp : input;
  const contentType = useWebp ? "image/webp" : mimeFromExt(ext);

  const result = {
    status: "ok",
    url,
    from: input.length,
    to: body.length,
    savedPct: Math.round((1 - body.length / input.length) * 100),
  };
  if (DRY) {
    result.status = "dry";
    return result;
  }

  const { error: uErr } = await supa.storage.from(bucket).upload(path, body, {
    upsert: true,
    contentType,
    cacheControl: "31536000",
  });
  if (uErr) return { status: "error-subida", url, err: uErr.message };
  return result;
}

async function main() {
  console.log(
    `\n${DRY ? "SIMULACIÓN (--dry): no se escribe nada" : "APLICANDO CAMBIOS"}\n`,
  );
  const urls = await collectUrls();
  console.log(`Imágenes encontradas: ${urls.length}\n`);

  let ok = 0,
    skip = 0,
    err = 0,
    totFrom = 0,
    totTo = 0;

  for (let i = 0; i < urls.length; i += CONCURRENCY) {
    const batch = urls.slice(i, i + CONCURRENCY);
    const results = await Promise.all(batch.map(processOne));
    for (const r of results) {
      const name = r.url.split("/").pop();
      if (r.status === "ok" || r.status === "dry") {
        ok++;
        totFrom += r.from;
        totTo += r.to;
        console.log(`  ✓ -${r.savedPct}%\t${name}`);
      } else if (r.status.startsWith("skip")) {
        skip++;
      } else {
        err++;
        console.warn(`  ✗ ${r.status}\t${name}\t${r.err ?? ""}`);
      }
    }
  }

  console.log(
    `\nResumen: ${ok} procesadas · ${skip} salteadas · ${err} con error`,
  );
  if (totFrom > 0) {
    const mb = (n) => (n / 1e6).toFixed(1);
    console.log(
      `Peso total: ${mb(totFrom)} MB → ${mb(totTo)} MB  (${Math.round(
        (1 - totTo / totFrom) * 100,
      )}% menos por carga)`,
    );
  }
  if (DRY) {
    console.log(
      "\nEra una simulación. Para aplicarlo de verdad, corré el mismo comando sin --dry.\n",
    );
  }
}

main().catch((e) => {
  console.error("\nError fatal:", e.message ?? e);
  process.exit(1);
});
