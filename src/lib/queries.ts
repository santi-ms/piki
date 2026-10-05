import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getPublicClient } from "@/lib/supabase/public";
import { getCurrentUser } from "@/lib/supabase/auth";
import { CATALOG_TAGS } from "@/lib/cache-tags";

// Sobre unstable_cache: en esta versión de Next quedó reemplazado por la
// directiva `use cache`, que necesita `cacheComponents: true` en la config.
// Ese flag cambia el modelo de renderizado de TODAS las rutas de la app
// (prerenderizado parcial + <Activity> en las navegaciones), así que no es
// algo para activar de costado junto con esto. unstable_cache sigue soportado
// y hace exactamente lo que hace falta acá; la migración es un cambio aparte.

// Fallback histórico — usar getCityCenter(citySlug) para el centro real
// de la ciudad activa del usuario.
export const OBERA_CENTER = { lat: -27.4878, lng: -55.1199 };

export async function getCityCenter(
  citySlug?: string | null,
): Promise<{ lat: number; lng: number; name: string }> {
  if (citySlug) {
    const supabase = await createClient();
    const { data } = await supabase
      .from("cities")
      .select("name, center_lat, center_lng")
      .eq("slug", citySlug)
      .maybeSingle();
    if (data) return { lat: data.center_lat, lng: data.center_lng, name: data.name };
  }
  return { ...OBERA_CENTER, name: "Oberá" };
}

// Las ciudades cambian cuando abrimos una nueva. Una hora de TTL, más la
// invalidación explícita por tag desde el panel, es de sobra.
const getCitiesCached = unstable_cache(
  async () => {
    const supabase = getPublicClient();
    const { data, error } = await supabase
      .from("cities")
      .select(
        `id, name, slug, province, is_pre_launch, center_lat, center_lng,
         wheel_enabled, free_delivery_enabled, created_at,
         launch_commission_rate, launch_commission_days, launch_commission_until`,
      )
      .eq("active", true)
      .order("name")
      // wheel_enabled es más nueva que los tipos generados de Supabase. Sin
      // declarar la forma acá, el select entero queda como error de tipo y se
      // rompen todas las pantallas que usan getCities().
      .returns<
        {
          id: string;
          name: string;
          slug: string;
          province: string;
          is_pre_launch: boolean;
          center_lat: number;
          center_lng: number;
          wheel_enabled: boolean;
          free_delivery_enabled: boolean;
          // Para ordenar los anuncios de apertura por la ciudad más reciente
          // (ver sumate-comercio). El orden general sigue siendo por nombre.
          created_at: string;
          // numeric de Postgres viaja como texto en el JSON de PostgREST, así
          // que nunca hay que compararlo contra un número sin convertirlo.
          launch_commission_rate: string | number | null;
          launch_commission_days: number;
          launch_commission_until: string | null;
        }[]
      >();
    if (error) throw error;
    return data ?? [];
  },
  ["cities"],
  { revalidate: 3600, tags: [CATALOG_TAGS.cities] },
);

export async function getCities() {
  return getCitiesCached();
}

const getPreLaunchModeCached = unstable_cache(
  async (citySlug: string | null): Promise<boolean> => {
    const supabase = getPublicClient();
    if (citySlug) {
      const { data } = await supabase
        .from("cities")
        .select("is_pre_launch")
        .eq("slug", citySlug)
        .maybeSingle();
      if (data) return data.is_pre_launch;
    }
    // fallback al flag global
    const { data } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "pre_launch_mode")
      .maybeSingle();
    return data?.value === true;
  },
  ["pre-launch-mode"],
  { revalidate: 300, tags: [CATALOG_TAGS.cities] },
);

export async function getPreLaunchMode(citySlug?: string | null): Promise<boolean> {
  return getPreLaunchModeCached(citySlug ?? null);
}

/**
 * Si se puede pedir sin cuenta (pagando sólo con Mercado Pago).
 *
 * Es un interruptor y no una constante porque prender esto no depende sólo del
 * código: hace falta habilitar "Anonymous sign-ins" en el panel de Supabase,
 * poner el CAPTCHA en ese endpoint y bajarle el rate limit. Hasta que esas tres
 * cosas estén, el flag queda en false y quien no tiene sesión sigue yendo a
 * iniciar sesión, igual que siempre.
 *
 * Ante cualquier error devuelve false: si no podemos confirmar que está
 * habilitado, el camino seguro es el de siempre.
 */
const getGuestCheckoutEnabledCached = unstable_cache(
  async (): Promise<boolean> => {
    try {
      const supabase = getPublicClient();
      const { data } = await supabase
        .from("platform_settings")
        .select("value")
        .eq("key", "guest_checkout_enabled")
        .maybeSingle();
      return data?.value === true;
    } catch {
      return false;
    }
  },
  ["guest-checkout-enabled"],
  { revalidate: 300, tags: [CATALOG_TAGS.settings] },
);

export async function getGuestCheckoutEnabled(): Promise<boolean> {
  return getGuestCheckoutEnabledCached();
}

// Las categorías son fijas: se tocan cuando sumamos un rubro nuevo.
const getCategoriesCached = unstable_cache(
  async () => {
    const supabase = getPublicClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, slug, name, icon, display_order")
      .eq("is_active", true)
      .order("display_order");
    if (error) throw error;
    return data ?? [];
  },
  ["categories"],
  { revalidate: 3600, tags: [CATALOG_TAGS.categories] },
);

export async function getCategories() {
  return getCategoriesCached();
}

// Código del cupón de bienvenida (ver migración 47) — un uso por usuario.
const WELCOME_COUPON_CODE = "Piki2500";

// Que el cupón exista y esté activo es idéntico para todo el mundo, así que
// esa mitad va cacheada. Si este usuario ya lo usó o no se consulta aparte,
// con su sesión, abajo.
const getActiveWelcomeCouponId = unstable_cache(
  async (): Promise<string | null> => {
    const supabase = getPublicClient();
    // Por RPC y no leyendo la tabla: la policy que dejaba a cualquiera hacer
    // SELECT sobre `coupons` se cerró, porque con la clave pública que viaja en
    // la app se podían listar TODOS los códigos activos —incluidos los
    // RULETA-XXXXXXXX que ganó otra persona— y después usarlos.
    // welcome_coupon_id devuelve el id de un código puntual y nada más.
    const { data } = await supabase.rpc("welcome_coupon_id" as never, {
      p_code: WELCOME_COUPON_CODE,
    } as never);
    return (data as string | null) ?? null;
  },
  ["welcome-coupon"],
  { revalidate: 300, tags: [CATALOG_TAGS.coupons] },
);

// Si mostrar o no la card de "tenés un cupón de bienvenida" en el home.
// Lo primero es que el cupón exista y esté activo: antes se salteaba ese
// chequeo cuando no había sesión —"total es un incentivo para registrarse"—
// así que al desactivar el cupón la card le seguía prometiendo $2500 OFF a
// todo el que entraba sin loguearse, que es justamente el público que la ve.
// Recién después, con sesión, se oculta si ya lo usó.
export async function hasAvailableWelcomeCoupon(): Promise<boolean> {
  const couponId = await getActiveWelcomeCouponId();
  if (!couponId) return false;

  const user = await getCurrentUser();
  if (!user) return true;

  const supabase = await createClient();
  const { data: usage } = await supabase
    .from("coupon_usages")
    .select("id")
    .eq("coupon_id", couponId)
    .eq("user_id", user.id)
    .maybeSingle();

  return !usage;
}

// Hasta qué día dura la promo de envío gratis. Se cachea la FECHA y no el
// "está activa": si guardáramos el booleano, la promo seguiría mostrándose
// hasta cinco minutos después de medianoche. Comparando la fecha en cada
// render, se apaga puntual.
const getFreeDeliveryUntil = unstable_cache(
  async (): Promise<string | null> => {
    const supabase = getPublicClient();
    const { data } = await supabase
      .from("platform_settings")
      .select("value")
      .eq("key", "free_delivery_until_date")
      .maybeSingle();
    return typeof data?.value === "string" ? data.value : null;
  },
  ["free-delivery-until"],
  { revalidate: 300, tags: [CATALOG_TAGS.settings] },
);

export async function isFreeDeliveryPromoActive(): Promise<boolean> {
  const until = await getFreeDeliveryUntil();
  if (!until) return false;
  // "en-CA" da YYYY-MM-DD, que se puede comparar como texto. La zona horaria
  // es la misma que usa is_free_delivery_promo_active() en la base, para que
  // el cartel y el precio real nunca se contradigan.
  const hoy = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
  return until >= hoy;
}

// Espejo de is_free_delivery_now() (migración 112). Los valores se repiten acá
// porque el banner se arma en el server sin un pedido en la mano, y la función
// de la base necesita el subtotal para poder decidir. Si allá cambia el día o
// el mínimo, hay que cambiarlo también acá — si no, el cartel promete algo que
// el checkout después no cobra.
const FREE_DELIVERY_WEEKDAY = 4; // jueves, mismo criterio ISO que EXTRACT(ISODOW)
const FREE_DELIVERY_MIN_SUBTOTAL = 10000;

export type FreeDeliveryPromo = {
  active: boolean;
  /** Subtotal mínimo para que aplique, o null si aplica a cualquier monto. */
  minSubtotal: number | null;
};

// Qué promo de envío gratis anunciar en el home. Son dos, y no dicen lo mismo:
// la de fecha va sin mínimo, la del jueves arranca en $10.000. Devolver sólo un
// booleano obligaba al banner a elegir un texto para las dos, y con la del
// jueves el cartel mentía a quien pedía menos de ese monto.
export async function getFreeDeliveryPromo(
  citySlug: string | null,
): Promise<FreeDeliveryPromo> {
  // El envío gratis corre solo en las ciudades habilitadas (migración 121).
  // Sin este corte el cartel prometía envío gratis en ciudades donde la
  // comisión está bonificada y el checkout después lo cobraba igual.
  // Sin ciudad elegida se asume la de siempre, como el resto de la app.
  if (citySlug) {
    const ciudad = (await getCities()).find((c) => c.slug === citySlug);
    if (!ciudad?.free_delivery_enabled) return { active: false, minSubtotal: null };
  }
  if (await isFreeDeliveryPromoActive()) {
    return { active: true, minSubtotal: null };
  }
  // getDay() del server puede estar en otra zona horaria (Vercel corre en UTC),
  // así que el día sale de la fecha ya convertida a hora argentina.
  const hoyAR = new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
  // Mediodía UTC para que el Date no se corra de día al parsear.
  const diaSemana = new Date(`${hoyAR}T12:00:00Z`).getUTCDay();
  const isoDow = diaSemana === 0 ? 7 : diaSemana; // domingo = 7, como ISODOW
  if (isoDow === FREE_DELIVERY_WEEKDAY) {
    return { active: true, minSubtotal: FREE_DELIVERY_MIN_SUBTOTAL };
  }
  return { active: false, minSubtotal: null };
}

// El listado del catálogo. Un minuto de TTL: `is_open_now` lo recalcula un
// cron de Postgres cada minuto, así que cachear más tiempo mostraría comercios
// abiertos que ya cerraron. Cuando el propio comercio toca su interruptor de
// abierto/cerrado no se espera ese minuto — la acción invalida el tag y el
// cambio se ve enseguida (ver revalidateCatalogTag en las server actions).
const getBusinessesCached = unstable_cache(
  async (categorySlug: string | null, citySlug: string | null) => {
    const supabase = getPublicClient();

    let categoryId: string | undefined;
    if (categorySlug) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", categorySlug)
        .maybeSingle();
      if (!cat) return [];
      categoryId = cat.id;
    }

    let cityId: string | undefined;
    if (citySlug) {
      const { data: city } = await supabase
        .from("cities")
        .select("id")
        .eq("slug", citySlug)
        .maybeSingle();
      if (!city) return [];
      cityId = city.id;
    }

    return runBusinessesQuery(supabase, categoryId, cityId);
  },
  ["businesses"],
  { revalidate: 60, tags: [CATALOG_TAGS.businesses] },
);

export async function getBusinesses(opts: {
  categorySlug?: string;
  citySlug?: string | null;
} = {}) {
  // Sin ciudad elegida todavía (primera visita, sin cookie) no mostramos
  // nada — mezclar comercios de Oberá y El Dorado sin que el usuario haya
  // elegido dónde está sería mostrarle zonas equivocadas. El CityPickerModal
  // se encarga de pedirle que elija. Va antes del caché: no tiene sentido
  // guardar una lista vacía.
  if (opts.citySlug === null) return [];
  return getBusinessesCached(
    opts.categorySlug ?? null,
    opts.citySlug ?? null,
  );
}

export type ComercioConLogo = {
  slug: string;
  name: string;
  logo_url: string;
};

// Los comercios que tienen el logo cargado Y a los que se les puede pedir hoy.
//
// Es para la fila de logos de la landing, que es la primera prueba concreta que
// ve alguien que todavía no usó Piki: un número ("8+ comercios") no dice nada,
// pero el logo de la pizzería que conoce, sí. Por eso el filtro es el mismo que
// decide si un comercio es pedible en el catálogo — activo, con cuenta para
// cobrar, con menú cargado, con horarios, sin pausar y en una ciudad ya
// lanzada. Un logo que lleva a un comercio al que no se le puede pedir es peor
// que no mostrar nada.
//
// La ciudad se filtra con !inner: la landing no sabe dónde está el visitante
// (todavía no hay cookie), así que se muestran los de las ciudades que operan.
const getComerciosConLogoCached = unstable_cache(
  async (): Promise<ComercioConLogo[]> => {
    const supabase = getPublicClient();
    const { data, error } = await supabase
      .from("businesses")
      .select(
        `slug, name, logo_url, sort_order,
         mp_user_id, settles_via_platform, admin_paused,
         products ( count ),
         hours:business_hours ( is_closed ),
         cityRef:cities!inner ( is_pre_launch )`,
      )
      .eq("status", "active")
      .eq("cityRef.is_pre_launch", false)
      .not("logo_url", "is", null)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true });
    if (error) {
      // La landing tiene que seguir cargando aunque esto falle: la fila de
      // logos es un agregado, no el contenido de la página.
      console.error("getComerciosConLogo", error);
      return [];
    }
    return (data ?? [])
      .filter(
        (b) =>
          (Boolean(b.mp_user_id) || Boolean(b.settles_via_platform)) &&
          !b.admin_paused &&
          (b.products?.[0]?.count ?? 0) > 0 &&
          // Y que tenga horarios cargados. Sin ninguna fila, is_open_now queda
          // en false para siempre y el comercio se ve cerrado: el logo lleva a
          // una carta donde no se puede pedir, que es justo lo que este filtro
          // evita en los otros casos. Se pide "algún día abierto" y no
          // is_open_now a propósito — con is_open_now la fila de la landing
          // cambiaría según la hora, y una pizzería que cierra a la madrugada
          // desaparecería de la portada hasta el otro día.
          (b.hours ?? []).some((h) => !h.is_closed),
      )
      .map((b) => ({ slug: b.slug, name: b.name, logo_url: b.logo_url! }));
  },
  ["comercios-con-logo"],
  { revalidate: 300, tags: [CATALOG_TAGS.businesses] },
);

export async function getComerciosConLogo(): Promise<ComercioConLogo[]> {
  return getComerciosConLogoCached();
}

async function runBusinessesQuery(
  supabase: ReturnType<typeof getPublicClient>,
  categoryId: string | undefined,
  cityId: string | undefined,
) {
  let query = supabase
    .from("businesses")
    .select(
      `
      id, slug, name, description, cover_url, logo_url,
      avg_prep_time_minutes, min_order_amount, rating_avg, rating_count,
      is_open_now, status, mp_user_id, settles_via_platform, admin_paused, accepts_cash, sort_order,
      solo_encargo, entrega_desde,
      category:categories ( slug, name ),
      products ( count ),
      hours:business_hours ( day_of_week, opens_at, closes_at, is_closed )
    `,
    )
    .eq("status", "active")
    .order("sort_order", { ascending: true, nullsFirst: false })
    .order("name", { ascending: true });

  if (categoryId) query = query.eq("category_id", categoryId);
  if (cityId) query = query.eq("city_id", cityId);

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export type TopProduct = {
  product_id: string;
  name: string;
  // numeric de Postgres viaja como texto en el JSON de PostgREST.
  price: string | number;
  image_url: string | null;
  business_slug: string;
  business_name: string;
  business_open: boolean;
  unidades: number;
};

// "Lo más pedido" del home (RPC top_products, migración 127): los productos
// más vendidos de la ciudad, máximo 2 por comercio. Cinco minutos de TTL: la
// popularidad se mueve pedido a pedido, no hace falta más frescura, y cada
// llamada agrega sobre todos los pedidos históricos.
const getTopProductsCached = unstable_cache(
  async (citySlug: string): Promise<TopProduct[]> => {
    const supabase = getPublicClient();
    const { data, error } = await supabase.rpc("top_products", {
      p_city_slug: citySlug,
      p_limit: 8,
    });
    if (error) throw error;
    return (data ?? []) as TopProduct[];
  },
  ["top-products"],
  { revalidate: 300, tags: [CATALOG_TAGS.businesses] },
);

export async function getTopProducts(
  citySlug: string | null,
): Promise<TopProduct[]> {
  if (!citySlug) return [];
  try {
    return await getTopProductsCached(citySlug);
  } catch (err) {
    // La fila es un extra del home: si falla, el home sale sin ella.
    console.error("getTopProducts", err);
    return [];
  }
}

// Búsqueda server-side por nombre de producto. Devuelve el set de
// business_ids cuyo catálogo matchea. El cliente intersecta esto con su
// lista local de comercios. Mucho más liviano que descargar todos los
// productos en cada visita al home.
export async function searchBusinessesByProduct(q: string): Promise<string[]> {
  const trimmed = q.trim();
  if (trimmed.length < 2) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_businesses_by_product", {
    p_query: trimmed,
  });
  if (error) {
    console.error("searchBusinessesByProduct", error);
    return [];
  }
  return (data ?? []) as string[];
}

// `hours` lo traía sólo la consulta del listado. Resultado: la tarjeta del
// inicio decía "Cerrado · abre 19:00" y la pantalla del comercio, que es
// adonde lleva esa tarjeta, decía apenas "Cerrado" — justo donde la pregunta
// "¿me conviene esperar?" pesa más, porque ya se entró a mirar la carta.
export async function getBusinessBySlug(slug: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("businesses")
    .select(
      `
      id, slug, name, description, cover_url, logo_url, phone,
      street, number, city, neighborhood,
      avg_prep_time_minutes, min_order_amount, rating_avg, rating_count,
      is_open_now, status, return_policy, mp_user_id, settles_via_platform, admin_paused,
      solo_encargo, entrega_desde,
      category:categories ( slug, name ),
      cityRef:cities ( slug, is_pre_launch ),
      hours:business_hours ( day_of_week, opens_at, closes_at, is_closed )
    `,
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getMyAddresses() {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  // Vía RPC (no select directo) para traer el flag at_center: marca las
  // direcciones cuyo pin quedó en el centro (sin ubicación real), mismo
  // criterio que el guard de create_order. Lo usan "Mis direcciones" (aviso)
  // y el checkout (frenar antes de confirmar).
  const { data, error } = await supabase.rpc("my_addresses");
  if (error) throw error;
  return data ?? [];
}

// Para precargar el campo de teléfono en el checkout — muchos clientes lo
// dejan en blanco al registrarse y un rider necesita poder contactarlos.
export async function getMyPhone(): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("phone")
    .eq("id", user.id)
    .maybeSingle();
  return data?.phone ?? null;
}

// IDs de los comercios que el usuario marcó como favoritos. Liviano: solo
// trae la columna business_id para poder pintar el corazón en las cards.
export async function getMyFavoriteBusinessIds(): Promise<Set<string>> {
  const user = await getCurrentUser();
  if (!user) return new Set();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("favorites")
    .select("business_id")
    .eq("user_id", user.id);
  if (error) return new Set();
  return new Set((data ?? []).map((r) => r.business_id as string));
}

export async function getMyOrders() {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, status, payment_method, payment_status,
      subtotal, delivery_fee, total, distance_km,
      created_at, delivered_at, cancelled_at, customer_notes, rider_id,
      external_delivery,
      business:businesses ( id, slug, name, cover_url, min_order_amount ),
      items:order_items ( id, product_id, product_name, quantity, unit_price, product_image_url, selected_options )
    `,
    )
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false })
    // Sin tope esto trae todo el historial — un cliente activo en un año
    // tiene cientos de pedidos. La página /pedidos muestra los recientes,
    // hacemos paginación más adelante si se justifica.
    .limit(30);
  if (error) throw error;
  return data ?? [];
}

export async function getMyOrderRating(orderId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("ratings")
    .select("id, business_stars, business_comment, created_at")
    .eq("order_id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getMyOrder(orderId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, status, payment_method, payment_status,
      subtotal, delivery_fee, total, discount, distance_km, customer_notes,
      cash_change_for, delivery_address_snapshot, rider_id, rejection_reason,
      external_delivery, external_delivery_name,
      is_scheduled, scheduled_for, extra_prep_minutes,
      created_at, accepted_at, ready_at, picked_up_at, delivered_at, cancelled_at,
      rider_arrived_at_business_at,
      business:businesses ( id, slug, name, phone, cover_url, avg_prep_time_minutes, min_order_amount ),
      rider:riders ( id, vehicle_type, vehicle_plate, rating_avg,
        user:profiles!riders_user_id_fkey ( full_name, avatar_url )
      ),
      items:order_items ( id, product_id, product_name, quantity, unit_price, subtotal, product_image_url, selected_options )
    `,
    )
    .eq("id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

// Coordenadas del comercio para el mapa de recorrido del pedido. Va por RPC
// porque `businesses.location` es una geography y PostgREST la devuelve en
// WKB — get_business_location ya resuelve el lat/lng y aplica su propio gate
// (comercio activo, dueño o admin). Si el comercio dejó de estar activo,
// devuelve null y la pantalla del pedido simplemente no muestra el mapa.
export async function getBusinessCoords(
  businessId: string,
): Promise<{ lat: number; lng: number } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_business_location", {
    p_business_id: businessId,
  });
  if (error) return null;
  const coords = data as { lat?: number | null; lng?: number | null } | null;
  if (
    typeof coords?.lat !== "number" ||
    typeof coords?.lng !== "number" ||
    !Number.isFinite(coords.lat) ||
    !Number.isFinite(coords.lng)
  ) {
    return null;
  }
  return { lat: coords.lat, lng: coords.lng };
}

// Un grupo de opciones tal como lo ve el cliente en el menú: ya trae el
// min/max con el que quedó asignado al producto y solo las opciones
// disponibles (las pausadas no se muestran ni se pueden pedir).
export type MenuOptionGroup = {
  id: string;
  name: string;
  display_order: number;
  min_select: number;
  max_select: number;
  options: {
    id: string;
    name: string;
    price_delta: number;
    display_order: number;
  }[];
};

// `includePaused` es para el panel del comercio: ahí hay que ver también los
// productos pausados, porque si no, pausar uno lo hace desaparecer del editor
// y no hay forma de volver a activarlo (había que recrearlo de cero, con foto,
// precio y grupos de opciones). El catálogo que ve el cliente NO lo usa.
// Las categorías se filtran siempre por is_active: no hay UI que las desactive
// (borrarlas es un DELETE físico), así que no hay nada oculto que rescatar.
//
// `comoComercio` es la vista del dueño: lee los precios que ÉL cargó
// (base_price) bajo los mismos nombres de siempre, así el editor, el cambio
// masivo y todo lo que le cuelga se ven exactamente igual. Con el modelo de
// recargo, `price` es lo que ve y paga el cliente: mostrárselo al dueño le
// enseñaría sus productos un 10% más caros que como los cargó. El catálogo del
// cliente NO lo pasa.
export async function getBusinessMenu(
  businessId: string,
  {
    includePaused = false,
    comoComercio = false,
  }: { includePaused?: boolean; comoComercio?: boolean } = {},
) {
  const supabase = await createClient();

  let prodsQuery = supabase
    .from("products")
    .select(
      comoComercio
        ? "id, product_category_id, name, description, price:base_price, compare_at_price:base_compare_at_price, image_url, image_thumb_url, is_available, display_order"
        : "id, product_category_id, name, description, price, compare_at_price, image_url, image_thumb_url, is_available, display_order",
    )
    .eq("business_id", businessId)
    .order("display_order");
  if (!includePaused) prodsQuery = prodsQuery.eq("is_available", true);

  const [{ data: cats, error: ce }, { data: prods, error: pe }] =
    await Promise.all([
      supabase
        .from("product_categories")
        .select("id, name, display_order")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("display_order"),
      prodsQuery,
    ]);
  if (ce) throw ce;
  if (pe) throw pe;

  const products = prods ?? [];

  // Opciones: por cada producto, los grupos asignados (con su min/max) y las
  // opciones disponibles de cada grupo. Se arma un map productId → grupos[].
  // Solo consultamos si hay productos; los comercios sin opciones no pagan
  // ninguna query extra pesada.
  const productOptions: Record<string, MenuOptionGroup[]> = {};
  const productIds = products.map((p) => p.id);
  if (productIds.length > 0) {
    const [{ data: links }, { data: groups }] = await Promise.all([
      supabase
        .from("product_option_group_links")
        .select("product_id, group_id, min_select, max_select")
        .in("product_id", productIds),
      supabase
        .from("product_option_groups")
        .select(
          comoComercio
            ? "id, name, display_order, options:product_options(id, name, price_delta:base_price_delta, is_available, display_order)"
            : "id, name, display_order, options:product_options(id, name, price_delta, is_available, display_order)",
        )
        .eq("business_id", businessId)
        .order("display_order"),
    ]);

    const groupById = new Map(
      (groups ?? []).map((g) => [g.id as string, g]),
    );

    for (const link of links ?? []) {
      const g = groupById.get(link.group_id as string);
      if (!g) continue;
      const options = (g.options ?? [])
        .filter((o) => o.is_available)
        .sort((a, b) => a.display_order - b.display_order)
        .map((o) => ({
          id: o.id as string,
          name: o.name as string,
          price_delta: Number(o.price_delta),
          display_order: o.display_order as number,
        }));
      // Grupo sin ninguna opción disponible: no hay nada que mostrar, se
      // saltea SIEMPRE — antes esto valía sólo para los opcionales, y los
      // obligatorios se dejaban pasar "para que el comercio note que quedó sin
      // opciones activas". Pero el que lo notaba era el cliente, y de la peor
      // manera: el botón "Agregar" exige cumplir el mínimo de cada grupo, y en
      // un grupo vacío ese mínimo no se puede cumplir nunca. El producto
      // quedaba imposible de pedir, con un botón gris y sin explicación. El
      // comercio no se enteraba de nada: no mira la app del cliente.
      //
      // No hace falta crear un grupo vacío para llegar acá: alcanza con pausar
      // sus opciones, porque `options` ya filtró por is_available.
      //
      // El aviso ahora va donde sirve: al comercio, en el editor de la carta.
      if (options.length === 0) continue;
      (productOptions[link.product_id as string] ??= []).push({
        id: g.id as string,
        name: g.name as string,
        display_order: g.display_order as number,
        min_select: link.min_select ?? 0,
        max_select: link.max_select ?? 1,
        options,
      });
    }

    for (const pid of Object.keys(productOptions)) {
      productOptions[pid].sort((a, b) => a.display_order - b.display_order);
    }
  }

  return {
    categories: cats ?? [],
    products,
    productOptions,
  };
}
