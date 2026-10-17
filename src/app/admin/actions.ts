"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CATALOG_TAGS } from "@/lib/cache-tags";
import {
  notifyCustomer,
  notifyCustomerPrepExtended,
  notifyRidersNewPickup,
} from "@/lib/push/notifications";
import { refundOrderIfPaid } from "@/lib/orders/refund";
import { errorLegible } from "@/lib/errores-legibles";

type Result = { ok: true } | { error: string };

async function callRpc(
  fn:
    | "business_accept_order"
    | "business_reject_order"
    | "business_mark_ready"
    | "business_request_rider"
    | "business_mark_delivered",
  orderId: string,
  extra?: Record<string, unknown>,
): Promise<Result> {
  const supabase = await createClient();
  const args: Record<string, unknown> = { p_order_id: orderId, ...(extra ?? {}) };
  const { data: order, error } = await supabase.rpc(fn, args as never);
  if (error) return { error: errorLegible(error, "panel:pedidos") };
  if (fn === "business_reject_order" && order) await refundOrderIfPaid(order);
  return { ok: true };
}

export async function acceptOrderAction(slug: string, orderId: string) {
  const r = await callRpc("business_accept_order", orderId);
  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  if ("ok" in r) {
    // Los avisos corren DESPUÉS de responderle al comercio (after de
    // next/server). Antes se esperaban los dos en serie, así que el botón de
    // "Aceptar" quedaba girando mientras salían el push al cliente y el
    // broadcast a los repartidores — y aceptar rápido es el trabajo número uno.
    // Cada uno con su try/catch para que un fallo no cancele al otro.
    after(async () => {
      try { await notifyCustomer(orderId, "accepted"); }
      catch (err) { console.error("[acceptOrder] notifyCustomer:", err); }
    });
    after(async () => {
      try { await notifyRidersNewPickup(orderId); }
      catch (err) { console.error("[acceptOrder] notifyRidersNewPickup:", err); }
    });
  }
  return r;
}

export async function rejectOrderAction(
  slug: string,
  orderId: string,
  reason?: string,
) {
  const r = await callRpc("business_reject_order", orderId, { p_reason: reason ?? null });
  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  if ("ok" in r) {
    after(async () => {
      try { await notifyCustomer(orderId, "rejected"); }
      catch (err) { console.error("[rejectOrder] notifyCustomer:", err); }
    });
  }
  return r;
}

export async function markReadyAction(slug: string, orderId: string) {
  const r = await callRpc("business_mark_ready", orderId);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  if ("ok" in r) {
    after(async () => {
      try { await notifyCustomer(orderId, "ready"); }
      catch (err) { console.error("[markReady] notifyCustomer:", err); }
    });
  }
  return r;
}

export async function requestRiderAction(slug: string, orderId: string) {
  const r = await callRpc("business_request_rider", orderId);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  if ("ok" in r) {
    after(async () => {
      try { await notifyRidersNewPickup(orderId); }
      catch (err) { console.error("[requestRider] notifyRidersNewPickup:", err); }
    });
  }
  return r;
}

export async function markDeliveredAction(slug: string, orderId: string) {
  const r = await callRpc("business_mark_delivered", orderId);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  if ("ok" in r) {
    after(async () => {
      try { await notifyCustomer(orderId, "delivered"); }
      catch (err) { console.error("[markDelivered] notifyCustomer:", err); }
    });
  }
  return r;
}

export async function extendPrepTimeAction(
  slug: string,
  orderId: string,
  extraMinutes: number,
): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("business_extend_prep_time", {
    p_order_id: orderId,
    p_extra_minutes: extraMinutes,
  });
  if (error) return { error: errorLegible(error, "panel:pedidos") };
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  after(async () => {
      try { await notifyCustomerPrepExtended(orderId, extraMinutes); }
      catch (err) { console.error("[extendPrepTime] notify:", err); }
    });
  return { ok: true };
}

// is_open_now se recalcula solo cada minuto a partir del horario cargado
// (business_hours) vía pg_cron. Este toggle ya no es el control principal:
// cerrar acá es una excepción puntual ("cerré antes de lo previsto", vale
// para lo que queda del día de hoy); abrir solo tiene efecto real si el
// horario configurado lo permite ahora mismo — si el comercio nunca cargó
// horarios, se mantiene 100% manual como siempre.
export async function toggleOpenAction(slug: string, businessId: string, open: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "No autenticado." };

  // Cerrar y abrir van por comercio_abrir_cerrar y no por un UPDATE directo.
  //
  // El UPDATE llevaba .eq("owner_id", user.id), así que para el que atiende el
  // local —y para un segundo dueño, y para el admin de Piki— tocaba CERO filas.
  // Cero filas no es un error de Postgres: la rama de cerrar no lo miraba,
  // devolvía ok, y el panel cantaba "Tu comercio está cerrado" con el local
  // abierto recibiendo pedidos que nadie iba a preparar hasta que se
  // autocancelaran a los 15 minutos.
  //
  // La función pide puede_operar_comercio y toca DOS columnas. Ampliar la
  // política de UPDATE de businesses habría sido más corto y le habría abierto
  // al empleado el nombre, la dirección, la comisión y el Mercado Pago.
  if (!open) {
    const { data, error } = await supabase.rpc("comercio_abrir_cerrar", {
      p_business_id: businessId,
      p_abierto: false,
    });
    if (error) return { error: errorLegible(error, "panel:pedidos") };
    if (!(Array.isArray(data) ? data[0] : data)) {
      return { error: "No pudimos cerrar tu comercio. Probá de nuevo." };
    }
    revalidatePath(`/admin/${slug}`);
    // El catálogo del home está cacheado un minuto. Cuando el comercio se
    // cierra a sí mismo no puede esperar ese minuto: tiene que dejar de
    // recibir pedidos ya.
    revalidateTag(CATALOG_TAGS.businesses, "max");
    return { ok: true } as const;
  }

  // El "¿está dentro del horario cargado?" ya no se pregunta acá: lo resuelve
  // comercio_abrir_cerrar antes de escribir, así los dos valores se guardan
  // juntos y se ahorra un viaje a la base.
  //
  // Se mira la fila que vuelve para saber si pasó algo de verdad. Sin esto, un
  // comercio que no es el suyo (o un id equivocado) devolvía ok igual, porque
  // "0 filas afectadas" no es un error de Postgres.
  const { data, error } = await supabase.rpc("comercio_abrir_cerrar", {
    p_business_id: businessId,
    p_abierto: true,
  });
  if (error) return { error: errorLegible(error, "panel:pedidos") };
  const fila = Array.isArray(data) ? data[0] : data;
  if (!fila) return { error: "No pudimos abrir tu comercio. Probá de nuevo." };

  revalidatePath(`/admin/${slug}`);
  revalidateTag(CATALOG_TAGS.businesses, "max");

  // Devolver el estado REAL, no "salió bien".
  //
  // Cuando el horario cargado no cubre este momento, is_open_now vuelve en
  // false y el comercio sigue cerrado para los clientes. Antes esto devolvía
  // ok igual, los dos botones cantaban "Tu comercio ya está abierto", y al
  // refrescar volvía a aparecer el cartel rojo de "Estás cerrado" arriba del
  // mensaje verde. El dueño se quedaba esperando pedidos que no iban a entrar
  // y concluía que el panel estaba roto. Había cinco comercios activos justo
  // en esa situación cuando se encontró.
  //
  // De 00:30 a 9:00 tampoco abre aunque el horario lo cubra (cierre nocturno
  // de la plataforma, sin repartidores). El panel tiene que decir eso y no
  // mandarlo a cambiar un horario que está bien.
  if (!fila.is_open_now) {
    const { data: noche } = await supabase.rpc("en_cierre_nocturno");
    if (noche) return { ok: true, abierto: false, cierreNocturno: true } as const;
  }
  return { ok: true, abierto: fila.is_open_now, cierreNocturno: false } as const;
}

// ── Repartidor propio del comercio ──────────────────────────────────────
// Cuando no hay riders de Piki disponibles, el comercio despacha con su
// propia gente. Apenas se asigna, el pedido sale del pool: ningún rider de
// la app puede tomarlo (lo garantiza rider_claim_order + la política RLS).

export async function assignExternalRiderAction(
  slug: string,
  orderId: string,
  name?: string,
  phone?: string,
  // Lo que le cobra el repartidor. Piki se lo reembolsa al comercio, así que
  // sin este dato el comercio queda debiendo todo lo que cobró de envío.
  cost?: number,
): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("business_assign_external_rider", {
    p_order_id: orderId,
    p_name: name?.trim() || undefined,
    p_phone: phone?.trim() || undefined,
    p_cost: Number.isFinite(cost) && (cost as number) >= 0 ? cost : undefined,
  });
  if (error) return { error: errorLegible(error, "panel:pedidos") };
  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  return { ok: true };
}

// El comercio suele enterarse del número real recién cuando el repartidor
// vuelve a cobrarle, así que el costo tiene que poder corregirse después de
// despachar — incluso con el pedido ya entregado. Es lo que decide cuánto le
// reintegramos, no un dato decorativo.
export async function updateExternalRiderCostAction(
  slug: string,
  orderId: string,
  cost: number,
): Promise<Result> {
  if (!Number.isFinite(cost) || cost < 0) {
    return { error: "Poné un monto válido." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("business_update_external_rider_cost", {
    p_order_id: orderId,
    p_cost: cost,
  });
  if (error) return { error: errorLegible(error, "panel:pedidos") };
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  revalidatePath(`/admin/${slug}/ingresos`);
  return { ok: true };
}

export async function clearExternalRiderAction(
  slug: string,
  orderId: string,
): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("business_clear_external_rider", {
    p_order_id: orderId,
  });
  if (error) return { error: errorLegible(error, "panel:pedidos") };
  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  // Vuelve al pool: los riders tienen que volver a verlo.
  after(async () => {
      try { await notifyRidersNewPickup(orderId); }
      catch (err) { console.error("[clearExternalRider] notifyRidersNewPickup:", err); }
    });
  return { ok: true };
}

export async function markExternalPickedUpAction(
  slug: string,
  orderId: string,
): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("business_mark_external_picked_up", {
    p_order_id: orderId,
  });
  if (error) return { error: errorLegible(error, "panel:pedidos") };
  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/pedidos`);
  revalidatePath(`/admin/${slug}/pedidos/${orderId}`);
  after(async () => {
      try { await notifyCustomer(orderId, "in_transit"); }
      catch (err) { console.error("[markExternalPickedUp] notifyCustomer:", err); }
    });
  return { ok: true };
}
