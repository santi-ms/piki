import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");

function load(file, mocks = {}, globals = {}) {
  const filename = path.join(root, file);
  const source = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    fileName: filename,
  }).outputText;
  const loaded = { exports: {} };
  const localRequire = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith("@/")) return load(`src/${name.slice(2)}.ts`, mocks, globals);
    return require(name);
  };
  vm.runInNewContext(`(function(require, module, exports) {${source}\n})`, {
    console, Date, setTimeout, clearTimeout, ...globals,
  }, { filename })(localRequire, loaded, loaded.exports);
  return loaded.exports;
}

function storage() {
  const data = new Map();
  return { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
}

function nodes(tree, predicate) {
  if (tree == null || typeof tree !== "object") return [];
  if (Array.isArray(tree)) return tree.flatMap((item) => nodes(item, predicate));
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}

const utils = { cn: (...args) => args.filter(Boolean).join(" "), formatARS: (value) => `$${value}`, formatDateTimeAR: String, mpServiceFee: () => 0 };
const iconMocks = new Proxy({}, { get: (_, key) => key === "categoryIcons" ? {} : String(key) });

test("Más rápidos respeta tiempos por encima del orden manual y deja desconocidos al final", () => {
  const BusinessCard = () => null;
  const { HomeClient } = load("src/app/(app)/inicio/home-client.tsx", {
    react: { useMemo: (fn) => fn(), useEffect() {}, useDeferredValue: (value) => value, useState: (value) => [value === "rating" ? "fastest" : value, () => {}] },
    "next/link": "a", "next/image": "img", "@/components/icons": iconMocks,
    "@/components/business-card": { BusinessCard }, "./promo-carousel": { PromoCarousel: "promo" },
    "./mas-pedidos": { MasPedidos: "popular" }, "@/components/business-search-action": {}, "@/lib/utils": utils,
  });
  const business = (id, time, order, open = true) => ({ id, slug: id, name: id, avg_prep_time_minutes: time, sort_order: order, is_open_now: open, mp_user_id: 1, products: [{ count: 1 }] });
  const tree = HomeClient({ categories: [], businesses: [business("lento", 30, 0), business("desconocido", null, -2), business("rápido", 5, 9999), business("cerrado", 1, -5, false)] });
  assert.deepEqual(nodes(tree, (node) => node.type === BusinessCard).map((node) => node.props.slug), ["rápido", "lento", "desconocido", "cerrado"]);
  assert.equal(nodes(tree, (node) => node.type === "promo").length, 1);
  assert.equal(nodes(tree, (node) => node.type === "popular").length, 1);
});

test("un producto cerrado conserva descripción completa sin ofrecer agregar", () => {
  const { ProductOptionsModal } = load("src/components/product-options-modal.tsx", {
    react: { useMemo: (fn) => fn(), useState: (initial) => [typeof initial === "function" ? initial() : initial, () => {}] },
    "next/image": "img", "@/components/ui/modal": { Modal: "dialog" }, "@/components/icons": iconMocks,
    "@/lib/cart-store": { useCart: (selector) => selector({ add: () => assert.fail("No puede comprar cerrado") }) }, "@/lib/utils": utils,
  });
  const description = "Una descripción larga que debe poder leerse completa, incluso antes de que abra el local.";
  const tree = ProductOptionsModal({ open: true, onClose() {}, product: { id: "p", name: "Producto", price: 500, description }, business: {}, groups: [], isOpen: false });
  assert.equal(nodes(tree, (node) => node.type === "p").some((node) => node.props.children === description), true);
  assert.equal(nodes(tree.props.footer, (node) => node.type === "button").length, 0);
});

test("borradores vencidos o corruptos se descartan; almacenamiento bloqueado no rompe el checkout", () => {
  const sessionStorage = storage();
  const { readCheckoutDraft, saveCheckoutDraft } = load("src/lib/checkout-draft.ts", {}, { sessionStorage });
  const value = { phone: "3755123456", nombre: "Ana", notes: "", addressMode: "new", savedId: "", na: { label: "Casa", street: "Prueba", number: "1", apartment: "", neighborhood: "", reference: "", is_default: false }, coords: { lat: -27.48, lng: -55.12 }, coordsFromGoogle: false, coordsManual: true };
  saveCheckoutDraft("usuario-a", value);
  assert.equal(readCheckoutDraft("usuario-a").phone, value.phone);
  assert.equal(readCheckoutDraft("usuario-b"), null);
  sessionStorage.setItem("vencido", JSON.stringify({ ...value, expiresAt: 1 }));
  sessionStorage.setItem("corrupto", "{invalid");
  assert.equal(readCheckoutDraft("vencido"), null);
  assert.equal(readCheckoutDraft("corrupto"), null);
  const blocked = load("src/lib/checkout-draft.ts", {}, { sessionStorage: { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } } });
  assert.equal(blocked.readCheckoutDraft("key"), null);
  assert.doesNotThrow(() => blocked.saveCheckoutDraft("key", value));
});

test("el checkout comparte reglas de contacto y devuelve el id antes de navegar en efectivo", async () => {
  const validations = load("src/lib/checkout-validation.ts");
  assert.equal(validations.usablePhone("+54 3755 123456"), true);
  assert.equal(validations.usablePhone("1111111111"), false);
  assert.equal(validations.usablePhone("123456"), false);
  let created = 0;
  const db = {
    auth: { getUser: async () => ({ data: { user: { id: "customer", is_anonymous: false } } }) },
    from: () => ({ update: () => ({ eq: async () => ({ error: null }) }) }),
    rpc: async () => { created++; return { data: "saved-order", error: null }; },
  };
  const { checkoutAction } = load("src/app/(app)/carrito/actions.ts", {
    "@/lib/checkout-validation": validations, "next/cache": { revalidatePath() {} },
    "@/lib/supabase/server": { createClient: async () => db }, "@/lib/supabase/admin": { getAdminClient: () => db },
    "@/lib/rate-limit": { rateLimit: async () => ({ ok: true }) },
    "@/lib/push/notifications": { notifyBusinessOwnerNewOrder: async () => {} },
    "@/lib/email/order-events": { emailCustomerOrderEvent: async () => {} },
  });
  const input = { businessId: "b", items: [{ product_id: "p", quantity: 1 }], addressId: "address", phone: "3755123456", paymentMethod: "cash" };
  assert.equal((await checkoutAction({ ...input, phone: "123456" })).error.length > 0, true);
  assert.equal(created, 0);
  assert.equal((await checkoutAction(input)).orderId, "saved-order");
  assert.equal(created, 1);
});

test("fallar al abrir MP y recargar conserva el pedido; reintentar no crea otro", async () => {
  const sessionStorage = storage();
  const orderId = "12345678-1234-4123-8123-123456789abc";
  let created = 0;
  const paymentRequests = [];
  let savedStatus = "pending_payment";
  const props = { userId: "customer", citySlug: "obera", addresses: [{ id: "address", label: "Casa", street: "Prueba", number: "1", is_default: true }], defaultLat: -27.48, defaultLng: -55.12, cityName: "Oberá", initialPhone: "3755123456", misCupones: [], esInvitado: false };
  const cart = { items: [{ lineId: "p", productId: "p", name: "Producto", price: 500, quantity: 1 }], businessId: "business", businessName: "Comercio", businessSlug: "comercio", businessMinOrder: 0, clear() {} };

  function mount() {
    const values = [], effects = [], jobs = [], timers = [];
    let index = 0, tree;
    const react = {
      useState(initial) {
        const at = index++;
        if (!(at in values)) values[at] = typeof initial === "function" ? initial() : initial;
        return [values[at], (next) => { values[at] = typeof next === "function" ? next(values[at]) : next; }];
      },
      useRef(initial) { const at = index++; return values[at] ??= { current: initial }; },
      useSyncExternalStore() { index++; return true; },
      useEffect(fn, deps) {
        const at = index++;
        if (!values[at] || deps.some((dep, n) => !Object.is(dep, values[at][n]))) { values[at] = deps; effects.push(fn); }
      },
      useTransition() { index++; return [false, (fn) => jobs.push(Promise.resolve().then(fn))]; },
    };
    const db = {
      auth: { getSession: async () => ({ data: { session: { user: { id: "customer" } } } }) },
      from(table) { return { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: table === "orders" ? { status: savedStatus } : { avg_prep_time_minutes: 10, accepts_cash: true, accepts_scheduled: false }, error: null }) }; },
      rpc: async (name) => ({ data: name === "business_cash_blocked" ? false : name === "get_business_location" ? null : { ok: true, distance_km: 1, delivery_fee: 100 } }),
    };
    const mocks = {
      react, "next/link": "a", "next/dynamic": { default: () => "map" }, "next/navigation": { useRouter: () => ({ push() {}, refresh() {} }) },
      "@/lib/cart-store": { useCart: (selector) => selector(cart) }, "@/lib/utils": utils,
      "@/lib/supabase/client": { createClient: () => db }, "@/components/icons": iconMocks,
      "@/app/(app)/carrito/actions": { checkoutAction: async () => { created++; return { orderId }; }, validateCouponAction: async () => ({ error: "Sin cupón" }) },
      "@/components/meta-pixel": { trackPixelEvent() {} }, "@/lib/geolocate": {}, "@/lib/geo": { cityBounds: () => [] },
      sonner: { toast: { error() {}, success() {} } }, "@/components/empty-state": { EmptyHero: "empty" },
      "@/components/ui/button": { buttonClasses: () => "button" }, "@/components/ui/page-header": { PageHeader: "header" },
      "@/components/ui/card": { Card: "card" }, "@/components/ui/chip": { Chip: "chip" }, "@/components/ui/input": { Input: "input" },
      "@/components/address-autocomplete": { AddressAutocomplete: "address" }, "@/lib/cupon-label": {},
    };
    const { CheckoutForm } = load("src/app/(app)/checkout/checkout-form.tsx", mocks, {
      sessionStorage, window: { setInterval: () => 1, clearInterval() {}, location: {} },
      setTimeout: (fn) => { timers.push(fn); return 1; }, clearTimeout() {},
      fetch: async (_url, request) => { paymentRequests.push(JSON.parse(request.body).orderId); throw new Error("offline"); },
    });
    const render = () => { index = 0; tree = CheckoutForm(props); };
    return {
      async flush() {
        for (let pass = 0; pass < 5; pass++) {
          render();
          while (effects.length) effects.shift()();
          while (timers.length) timers.shift()();
          await Promise.resolve(); await Promise.resolve();
          await Promise.all(jobs.splice(0));
        }
        render();
        return tree;
      },
    };
  }
  const first = mount();
  let tree = await first.flush();
  const confirm = nodes(tree, (node) => node.type === "button" && node.props.children === "Confirmar pedido")[0];
  assert.ok(confirm, "El formulario válido permite confirmar");
  confirm.props.onClick();
  tree = await first.flush();
  assert.equal(created, 1);
  assert.equal(paymentRequests.length, 1);
  assert.ok(nodes(tree, (node) => node.type === "button" && node.props.children === "Reintentar pago").length);

  const afterReload = mount();
  tree = await afterReload.flush();
  const retry = nodes(tree, (node) => node.type === "button" && node.props.children === "Reintentar pago")[0];
  assert.ok(retry, "La recarga restaura el pedido pendiente");
  retry.props.onClick();
  await afterReload.flush();
  assert.equal(created, 1);
  assert.deepEqual(paymentRequests, [orderId, orderId]);
  savedStatus = "delivered";
  const nextPurchase = await mount().flush();
  assert.equal(nodes(nextPurchase, (node) => node.type === "button" && node.props.children === "Reintentar pago").length, 0);
  assert.equal(sessionStorage.getItem("piki-payment:v1:customer:business"), null);
});

test("el seguimiento pausa consultas al ocultarse o perder conexión y limpia sus listeners", () => {
  const callbacks = new Map();
  const document = { visibilityState: "visible", addEventListener: (name, callback) => callbacks.set(name, callback), removeEventListener: (name) => callbacks.delete(name) };
  const navigator = { onLine: true };
  let refreshes = 0, tick, cleared = false, cleanup;
  const router = { refresh: () => refreshes++ };
  const window = {
    setInterval(callback) { tick = callback; return 1; }, clearInterval() { cleared = true; },
    addEventListener: (name, callback) => callbacks.set(name, callback), removeEventListener: (name) => callbacks.delete(name),
  };
  const { RefreshStatus } = load("src/app/seguimiento/[id]/refresh-status.tsx", {
    react: { useState: (value) => [value, () => {}], useTransition: () => [false, (fn) => fn()], useEffect: (fn) => { cleanup = fn(); } },
    "next/navigation": { useRouter: () => router },
  }, { window, document, navigator });
  RefreshStatus({ updatedAt: "2026-10-20T18:00:00Z", closed: false });
  tick();
  assert.equal(refreshes, 1);
  document.visibilityState = "hidden";
  tick();
  assert.equal(refreshes, 1);
  document.visibilityState = "visible";
  navigator.onLine = false;
  tick();
  assert.equal(refreshes, 1);
  navigator.onLine = true;
  callbacks.get("online")();
  assert.equal(refreshes, 2);
  cleanup();
  assert.equal(cleared, true);
  assert.equal(callbacks.size, 0);
});
