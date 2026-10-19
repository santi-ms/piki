import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");

// Ejecuta los Server Components con datos controlados, sin tocar producción.
// .mjs sin .test/.spec para que Playwright no recoja esta suite de node:test.
function loadSource(file, mocks = {}, now = "2026-11-02T02:30:00Z") {
  const filename = path.join(root, file);
  const source = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    fileName: filename,
  }).outputText;
  const loaded = { exports: {} };
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return Date.parse(now); }
  }
  const localRequire = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith("@/")) return loadSource(`src/${name.slice(2)}.ts`, mocks, now);
    return require(name);
  };
  vm.runInNewContext("(function(require, module, exports) {" + source + "\n})", {
    Date: FixedDate,
  }, { filename })(localRequire, loaded, loaded.exports);
  return loaded.exports;
}

function makeDb(orders, { failOffset, beforeExecute } = {}) {
  const calls = [];
  const db = {
    from(table) {
      const filters = [];
      let offset = 0;
      let end = Infinity;
      let head = false;
      const query = {
        select(_cols, options) { head = Boolean(options?.head); return query; },
        gte(key, value) { filters.push((r) => Date.parse(r[key]) >= Date.parse(value)); return query; },
        eq(key, value) { filters.push((r) => r[key] === value); return query; },
        in(key, values) { filters.push((r) => values.includes(r[key])); return query; },
        order() { return query; },
        range(start, stop) { offset = start; end = stop; return query; },
        then(resolve, reject) {
          return (async () => {
            calls.push({ table, head, offset });
            await beforeExecute?.(table, head);
            if (table === "orders" && !head && offset === failOffset) {
              return { data: null, error: { message: "consulta interrumpida" } };
            }
            const rows = (table === "orders" ? orders : []).filter((r) => filters.every((f) => f(r)));
            return { data: head ? null : rows.slice(offset, end + 1), error: null, count: rows.length };
          })().then(resolve, reject);
        },
      };
      return query;
    },
  };
  return { db, calls };
}

function order(created_at, extra = {}) {
  return {
    id: created_at, created_at, business_id: "local", status: "delivered",
    total: 11400, subtotal: 10000, payment_method: "cash", delivery_fee: 1000,
    discount: 100, cash_service_fee: 500, commission_amount: 1000,
    markup_amount: 0, business_payout: 9000, external_delivery: false,
    external_delivery_cost: null, rider_payout_delivery_fee: 1200,
    discount_by_business: false, distance_km: 2, delivered_at: created_at,
    cancelled_at: null, ...extra,
  };
}

function mocks(db, businessIds = null) {
  return {
    "@/lib/supabase/admin": { getAdminClient: () => db },
    "@/lib/admin-city": {
      getAdminCityId: async () => businessIds ? "city" : null,
      getAdminCityBusinessIds: async () => businessIds,
    },
    "next/link": { default: function Link() {} },
    "../_components/admin-city-badge": { AdminCityBadge() {} },
    "../_components/riders-online-badge": { RidersOnlineBadge() {} },
    "@/components/realtime/orders-watcher": { OrdersWatcher() {} },
  };
}

function elements(node) {
  if (node == null || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(elements);
  return [node, ...elements(node.props?.children)];
}

async function metrics(orders, options = {}) {
  const { db, calls } = makeDb(orders, options);
  const { default: Page } = loadSource("src/app/admin-piki/metricas/page.tsx", mocks(db, options.businessIds));
  const tree = await Page();
  const gains = elements(tree).filter((el) => el.type?.name === "Ganancia");
  return { tree, calls, gains };
}

test("métricas conserva la semana del mes anterior y el límite de medianoche argentina", async () => {
  const { gains, calls } = await metrics([
    order("2026-10-26T02:59:59Z"), // fuera de las tres ventanas
    order("2026-10-26T03:00:00Z"), // inicio exacto de la semana
    order("2026-10-31T23:00:00Z"),
    order("2026-11-01T02:59:59Z"), // todavía octubre en Argentina
    order("2026-11-01T03:00:00Z"), // inicio exacto del mes y del día
    order("2026-11-02T02:15:00Z", { status: "cancelled" }),
  ]);
  assert.equal(gains.length, 3);
  const [today, week, month] = gains.map((el) => el.props.data);
  assert.equal(today.created, 2);
  assert.equal(today.delivered, 1);
  assert.equal(today.cancelled, 1);
  assert.equal(today.net, 1200);
  assert.equal(week.created, 5);
  assert.equal(week.net, 4800);
  assert.equal(month.created, 2);
  assert.equal(month.net, 1200);
  assert.equal(calls.filter((c) => c.table === "orders" && !c.head).length, 1);
});

test("métricas suma más de 1.000 pedidos y respeta la ciudad", async () => {
  const rows = Array.from({ length: 1001 }, (_, i) => order("2026-11-01T10:00:00Z", { id: String(i) }));
  rows.push(order("2026-11-01T10:00:00Z", { business_id: "otra-ciudad" }));
  const { gains, calls } = await metrics(rows, { businessIds: ["local"] });
  for (const el of gains) {
    assert.equal(el.props.data.created, 1001);
    assert.equal(el.props.data.net, 1001 * 1200);
  }
  assert.deepEqual(calls.filter((c) => c.table === "orders" && !c.head).map((c) => c.offset), [0, 1000]);
});

test("un error en la segunda página no presenta ganancias parciales como completas", async () => {
  const { gains, tree } = await metrics(
    Array.from({ length: 1001 }, () => order("2026-11-01T10:00:00Z")),
    { failOffset: 1000 },
  );
  assert.equal(gains.length, 0);
  assert.ok(elements(tree).some((el) => el.props?.children === "No pudimos cargar las métricas."));
});

test("una ciudad sin comercios muestra cero, sin incluir pedidos de otras ciudades", async () => {
  const { gains } = await metrics([order("2026-11-01T10:00:00Z")], { businessIds: [] });
  for (const el of gains) assert.equal(el.props.data.created, 0);
});

test("Pedidos inicia la consulta de riders mientras la consulta de órdenes sigue pendiente", async () => {
  let releaseOrders;
  const ridersStarted = new Promise((resolve) => { releaseOrders = resolve; });
  const { db } = makeDb([], {
    async beforeExecute(table) {
      if (table === "riders") releaseOrders();
      if (table === "orders") await ridersStarted;
    },
  });
  const { default: Page } = loadSource("src/app/admin-piki/pedidos/page.tsx", mocks(db));
  let timer;
  try {
    await Promise.race([
      Page({ searchParams: Promise.resolve({}) }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("riders quedó esperando a orders")), 1000); }),
    ]);
  } finally {
    clearTimeout(timer);
    releaseOrders();
  }
});
