"use server";

import { cookies } from "next/headers";
import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminClient } from "@/lib/supabase/admin";
import { CATALOG_TAGS } from "@/lib/cache-tags";
import { ADMIN_CITY_COOKIE } from "@/lib/admin-city";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import { sendEmail } from "@/lib/email/send";
import {
  businessApprovedEmail,
  businessRejectedEmail,
  riderApprovedEmail,
  riderRejectedEmail,
} from "@/lib/email/templates";
import { notifyCustomer, notifyRidersNewPickup } from "@/lib/push/notifications";
import { refundOrderIfPaid } from "@/lib/orders/refund";
import type { Database } from "@/lib/supabase/types";

type BizStatus = Database["public"]["Enums"]["business_status"];
type RiderStatus = Database["public"]["Enums"]["rider_status"];

async function assertAdmin() {
  const { user, role } = await getCurrentUserWithRole();
  if (!user || role !== "admin") throw new Error("No autorizado");
}

// Filtro de ciudad global del panel: guarda la elección en una cookie que
// leen todas las páginas del admin. "todas" (o vacío) = sin filtro.
export async function setAdminCityAction(slug: string) {
  await assertAdmin();
  const jar = await cookies();
  jar.set(ADMIN_CITY_COOKIE, slug || "todas", {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
  revalidatePath("/admin-piki", "layout");
  return { ok: true } as const;
}

export async function setBusinessStatusAction(id: string, status: BizStatus) {
  await assertAdmin();
  const supabase = getAdminClient();

  // We need the owner email + names before the RPC, so we can email after.
  // RLS allows admin to read businesses + auth.users via the join below.
  const { data: pre, error: preErr } = await supabase
    .from("businesses")
    .select(
      `id, name, slug,
       owner:profiles!businesses_owner_id_fkey(full_name, id)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (preErr) return { error: preErr.message };

  const { error } = await supabase.rpc("admin_set_business_status", {
    p_id: id,
    p_status: status,
  });
  if (error) return { error: error.message };

  // Fire-and-forget email. We resolve the email via auth.users (admin role).
  if (pre && (status === "active" || status === "rejected")) {
    const owner = Array.isArray(pre.owner) ? pre.owner[0] : pre.owner;
    if (owner?.id) {
      const { data: u } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", owner.id)
        .maybeSingle();
      // Profile doesn't carry email; the auth.users row does. Use the admin
      // function get_user_email (defined in 26_admin_helpers below) so this
      // works without service-role keys in the client.
      const { data: emailRow } = await supabase.rpc("admin_get_user_email", {
        p_user_id: u?.id ?? owner.id,
      });
      const email = (emailRow as string | null) ?? null;
      if (email) {
        const tpl =
          status === "active"
            ? businessApprovedEmail(owner.full_name ?? "", pre.name, pre.slug)
            : businessRejectedEmail(owner.full_name ?? "", pre.name);
        await sendEmail({ to: email, ...tpl });
      }
    }
  }

  revalidatePath("/admin-piki");
  // Aprobar o suspender cambia quien aparece en el home, que va cacheado.
  revalidateTag(CATALOG_TAGS.businesses, "max");
  return { ok: true } as const;
}

// Pausa un comercio sin tocar su estado ni su conexión de Mercado Pago —
// para cuando no responde mensajes o no está atento a los pedidos. Se
// muestra como "Próximamente" y no se le pueden hacer pedidos hasta que
// se despause.
export async function setBusinessAdminPausedAction(id: string, paused: boolean) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("businesses")
    .update({ admin_paused: paused })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki");
  revalidatePath("/inicio");
  revalidateTag(CATALOG_TAGS.businesses, "max");
  return { ok: true } as const;
}

export async function extendBusinessBonusAction(
  businessId: string,
  newUntilIso: string | null,
) {
  await assertAdmin();
  const supabase = getAdminClient();
  // Generated types declare p_new_until as non-null, but the underlying RPC
  // accepts NULL to clear the bonus. Cast through unknown to keep the
  // call honest at runtime.
  const args = {
    p_business_id: businessId,
    p_new_until: newUntilIso,
  } as unknown as { p_business_id: string; p_new_until: string };
  const { error } = await supabase.rpc("admin_extend_business_bonus", args);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki");
  revalidatePath(`/admin-piki/comercios/${businessId}`);
  return { ok: true } as const;
}

export async function createBusinessAction(data: {
  email: string;
  password: string;
  fullName: string;
  businessName: string;
  phone: string;
  categorySlug: string;
  citySlug: string;
  street: string;
  number?: string;
  neighborhood?: string;
  description?: string;
}) {
  await assertAdmin();
  const supabase = getAdminClient();

  // 1. Crear usuario en GoTrue (confirma email automáticamente)
  const { data: authData, error: authError } = await supabase.auth.admin.createUser({
    email: data.email,
    password: data.password,
    email_confirm: true,
  });
  if (authError) return { error: authError.message };

  const userId = authData.user.id;

  // 2. Crear el comercio y actualizar el perfil via SECURITY DEFINER RPC
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: bizId, error: bizError } = await (supabase as any).rpc("admin_create_business_for_user", {
    p_owner_id: userId,
    p_full_name: data.fullName,
    p_name: data.businessName,
    p_phone: data.phone,
    p_category_slug: data.categorySlug,
    p_street: data.street,
    p_number: data.number ?? null,
    p_neighborhood: data.neighborhood ?? null,
    p_description: data.description ?? null,
    // Sin esto el comercio nacía con el pin en el centro de Oberá, sin importar
    // su ciudad: la tarifa se calculaba desde ahí y el checkout rebotaba.
    p_city_slug: data.citySlug,
  });

  if (bizError) {
    // Rollback: eliminar el usuario de auth si el negocio falla. Si el
    // rollback en sí falla, no lo tragamos — el admin necesita saber que
    // puede haber quedado un usuario huérfano en auth.users para limpiar
    // a mano desde el dashboard de Supabase.
    const { error: rollbackError } = await supabase.auth.admin.deleteUser(userId);
    if (rollbackError) {
      console.error(
        `[createBusinessAction] Rollback falló — usuario huérfano en auth.users: ${userId} (${data.email})`,
        rollbackError.message,
      );
      return {
        error: `${bizError.message} — además, no se pudo limpiar el usuario creado (${data.email}). Borralo manualmente desde Supabase Auth si no vas a reintentar con ese email.`,
      };
    }
    return { error: bizError.message };
  }

  // 3. Asignar ciudad al comercio ANTES de activarlo. Un comercio activo sin
  //    ciudad se escapa del filtro por zona en el home y en el matching de
  //    pedidos a riders — por eso nunca debe quedar activo sin city_id.
  const warnings: string[] = [];
  if (bizId) {
    const { data: city } = await supabase
      .from("cities")
      .select("id")
      .eq("slug", data.citySlug)
      .maybeSingle();

    if (!city) {
      warnings.push(
        `no se encontró la ciudad "${data.citySlug}" — el comercio quedó sin activar, asignale la ciudad manualmente y activalo desde su ficha`,
      );
    } else {
      const { error: cityError } = await supabase
        .from("businesses")
        .update({ city_id: city.id })
        .eq("id", bizId as string);

      if (cityError) {
        warnings.push(
          `no se pudo asignar la ciudad (${cityError.message}) — el comercio quedó sin activar`,
        );
      } else {
        // 4. Activar el comercio recién creado, ya con ciudad asignada.
        //    admin_set_business_status detecta que commission_rate_bonus_until
        //    era NULL y lo setea a now() + 3 meses. La tarifa bonificada sale
        //    de commission_rate_bonus del comercio (10% para nuevos).
        const { error: activateError } = await supabase.rpc("admin_set_business_status", {
          p_id: bizId as string,
          p_status: "active",
        });
        if (activateError) {
          warnings.push(`no se pudo activar el comercio (${activateError.message})`);
        }
      }
    }
  }

  revalidatePath("/admin-piki");
  revalidateTag(CATALOG_TAGS.businesses, "max");
  if (warnings.length > 0) {
    return {
      ok: true,
      warning: `El comercio se creó, pero ${warnings.join(" y ")}. Revisalo desde su ficha en el panel.`,
    } as const;
  }
  return { ok: true } as const;
}

export async function updateBusinessDniAction(businessId: string, dniUrl: string) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("businesses")
    .update({ dni_responsable_url: dniUrl })
    .eq("id", businessId);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki");
  revalidatePath(`/admin-piki/comercios/${businessId}`);
  return { ok: true } as const;
}


// Reintenta el reembolso que falló, sin salir del panel. `refundOrderIfPaid`
// prueba con el token del comercio y, si ese rebota, con el de la plataforma
// — que es el único que MP acepta en los pagos con split. Si sale bien deja
// el pedido en 'refunded' y lo saca de la lista; si vuelve a fallar, deja el
// motivo legible en la fila para saber si conviene insistir o llamar a MP.
export async function retryRefundAction(
  orderId: string,
): Promise<{ ok: true; message: string } | { error: string }> {
  await assertAdmin();
  const supabase = getAdminClient();

  const { data: order, error } = await supabase
    .from("orders")
    .select("id, business_id, payment_method, payment_status, mercadopago_payment_id")
    .eq("id", orderId)
    .single();
  if (error || !order) {
    return { error: error?.message ?? "No se encontró el pedido." };
  }
  if (order.payment_status === "refunded") {
    return { error: "Este pedido ya figura como reembolsado." };
  }

  const outcome = await refundOrderIfPaid(order);
  revalidatePath("/admin-piki/reembolsos");
  revalidatePath(`/admin-piki/pedidos/${orderId}`);

  if (!outcome.ok) return { error: outcome.reason };

  try {
    await notifyCustomer(orderId, "refunded");
  } catch (err) {
    console.error("[retryRefund] notifyCustomer:", err);
  }

  return {
    ok: true,
    message:
      outcome.via === "ya_estaba"
        ? "El pago ya tenía la devolución hecha en Mercado Pago. Pedido actualizado."
        : `Reembolso enviado con el token de ${outcome.via}.`,
  };
}

// El admin resuelve a mano (desde el dashboard de MP) un reembolso que
// falló automáticamente, y lo marca acá para sacarlo de la lista de
// pendientes en /admin-piki/reembolsos.
export async function resolveRefundFailureAction(orderId: string) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("orders")
    .update({
      payment_status: "refunded",
      refund_failed_at: null,
      refund_failure_reason: null,
    })
    .eq("id", orderId);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/reembolsos");
  return { ok: true } as const;
}

// El admin transfirió el reintegro del cupón a un comercio y lo marca como
// pagado — sella business_coupon_reimbursed_at en todos los pedidos
// entregados y pendientes de ese comercio, sacándolos de la lista en
// /admin-piki/liquidacion.
export async function markCouponReimbursedAction(businessId: string) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("orders")
    .update({ business_coupon_reimbursed_at: new Date().toISOString() })
    .eq("business_id", businessId)
    .eq("status", "delivered")
    .gt("business_coupon_reimbursement", 0)
    .is("business_coupon_reimbursed_at", null);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/liquidacion");
  return { ok: true } as const;
}

// Marca (o desmarca) un pedido como entregado por un servicio externo
// (rider tercerizado), con nota y costo opcionales.
export async function setExternalDeliveryAction(
  orderId: string,
  data: {
    external: boolean;
    name?: string;
    phone?: string;
    note?: string;
    cost?: number | null;
  },
) {
  await assertAdmin();
  if (data.cost != null && (!Number.isFinite(data.cost) || data.cost < 0)) {
    return { error: "El costo del repartidor no puede ser negativo." };
  }
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("orders")
    .update({
      external_delivery: data.external,
      // 'piki' distingue esta entrega —que coordinaste vos y pagaste— de las
      // que despacha el comercio con su propio repartidor. Sin la marca, al
      // comercio le aparecían controles sobre una entrega que no maneja.
      external_delivery_by: data.external ? "piki" : null,
      // Nombre y teléfono existían en la tabla y sólo los cargaba el comercio.
      // Sin ellos, desde el panel no había forma de llamar al repartidor que
      // vos mismo conseguiste cuando el cliente pregunta dónde está su pedido.
      external_delivery_name: data.external ? (data.name?.trim() || null) : null,
      external_delivery_phone: data.external
        ? (data.phone?.trim() || null)
        : null,
      external_delivery_note: data.external ? (data.note?.trim() || null) : null,
      external_delivery_cost: data.external ? (data.cost ?? null) : null,
      external_delivery_assigned_at: data.external ? new Date().toISOString() : null,
    })
    .eq("id", orderId);
  if (error) return { error: error.message };
  revalidatePath(`/admin-piki/pedidos/${orderId}`);
  revalidatePath("/admin-piki/pedidos");
  return { ok: true } as const;
}

// "Retiró el pedido": el externo salió del local y va camino al cliente.
//
// Reusa la misma función que usa el comercio. Desde la migración 108 acepta que
// el externo lo haya conseguido Piki y no sólo el comercio — antes, un pedido
// despachado por vos quedaba clavado hasta que alguien lo marcaba entregado de
// una, y el cliente se perdía todo el tramo de "va en camino".
export async function adminMarkExternalPickedUpAction(orderId: string) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase.rpc("business_mark_external_picked_up", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  try {
    await notifyCustomer(orderId, "in_transit");
  } catch (err) {
    console.error("[adminMarkExternalPickedUp] notifyCustomer:", err);
  }
  revalidatePath(`/admin-piki/pedidos/${orderId}`);
  revalidatePath("/admin-piki/pedidos");
  return { ok: true } as const;
}

// Los pedidos cuelgan de businesses con ON DELETE CASCADE, así que borrar un
// comercio se lleva puesto TODO su historial de pedidos — incluidos los que
// están en curso y los que se pagaron con Mercado Pago, que quedarían sin
// mercadopago_payment_id con el que reembolsar. Se bloquea si hay pedidos
// vivos; para el resto, el aviso dice cuántos se van a perder.
const ESTADOS_VIVOS = [
  "pending_payment",
  "pending_business",
  "preparing",
  "ready_for_pickup",
  "awaiting_rider",
  "picked_up",
  "in_transit",
] as const;

export async function deleteBusinessAction(businessId: string) {
  await assertAdmin();
  const supabase = getAdminClient();

  const { count: vivos, error: countErr } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .in("status", ESTADOS_VIVOS);
  if (countErr) return { error: countErr.message };
  if (vivos && vivos > 0) {
    return {
      error: `Este comercio tiene ${vivos} pedido${vivos === 1 ? "" : "s"} en curso. Cerralos o cancelalos antes de borrarlo.`,
    };
  }

  const { error } = await supabase
    .from("businesses")
    .delete()
    .eq("id", businessId);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki");
  revalidatePath("/inicio");
  revalidateTag(CATALOG_TAGS.businesses, "max");
  return { ok: true } as const;
}

export async function setRiderStatusAction(id: string, status: RiderStatus) {
  await assertAdmin();
  const supabase = getAdminClient();

  const { data: pre, error: preErr } = await supabase
    .from("riders")
    .select(
      `id, profile:profiles!riders_user_id_fkey(id, full_name)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (preErr) return { error: preErr.message };

  const { error } = await supabase.rpc("admin_set_rider_status", {
    p_id: id,
    p_status: status,
  });
  if (error) return { error: error.message };

  if (pre && (status === "active" || status === "rejected")) {
    const profile = Array.isArray(pre.profile) ? pre.profile[0] : pre.profile;
    if (profile?.id) {
      const { data: emailRow } = await supabase.rpc("admin_get_user_email", {
        p_user_id: profile.id,
      });
      const email = (emailRow as string | null) ?? null;
      if (email) {
        const tpl =
          status === "active"
            ? riderApprovedEmail(profile.full_name ?? "")
            : riderRejectedEmail(profile.full_name ?? "");
        await sendEmail({ to: email, ...tpl });
      }
    }
  }

  revalidatePath("/admin-piki");
  return { ok: true } as const;
}

// ── Gestión de pedidos por el comercio, desde el panel admin ──────────────
// Piki (admin) a veces tiene que aceptar/gestionar un pedido por un comercio
// que no está mirando su panel. Los RPCs business_* no chequean dueño (sólo
// estado) y como admin (service role) tenemos permiso, así que reusamos los
// mismos que usa el comercio y replicamos sus notificaciones. Se revalida el
// panel admin en vez del panel del comercio.
type OrderActionResult = { ok: true } | { error: string };

async function adminOrderRpc(
  fn:
    | "business_accept_order"
    | "business_reject_order"
    | "business_mark_ready"
    | "business_mark_delivered"
    | "admin_cancel_order"
    | "admin_release_order_rider",
  orderId: string,
  extra?: Record<string, unknown>,
): Promise<OrderActionResult> {
  await assertAdmin();
  const supabase = getAdminClient();
  // `fn as never`: los tipos generados de Supabase se regeneran aparte y
  // todavía no incluyen las RPCs de admin nuevas.
  const { data: order, error } = await supabase.rpc(
    fn as never,
    { p_order_id: orderId, ...(extra ?? {}) } as never,
  );
  if (error) return { error: error.message };
  if ((fn === "business_reject_order" || fn === "admin_cancel_order") && order) {
    try {
      await refundOrderIfPaid(order as never);
    } catch (err) {
      console.error(`[${fn}] refund:`, err);
    }
  }
  revalidatePath("/admin-piki/pedidos");
  revalidatePath(`/admin-piki/pedidos/${orderId}`);
  return { ok: true };
}

export async function adminAcceptOrderAction(
  orderId: string,
): Promise<OrderActionResult> {
  const r = await adminOrderRpc("business_accept_order", orderId);
  if ("ok" in r) {
    try { await notifyCustomer(orderId, "accepted"); }
    catch (err) { console.error("[adminAccept] notifyCustomer:", err); }
    try { await notifyRidersNewPickup(orderId); }
    catch (err) { console.error("[adminAccept] notifyRiders:", err); }
  }
  return r;
}

export async function adminRejectOrderAction(
  orderId: string,
  reason?: string,
): Promise<OrderActionResult> {
  const r = await adminOrderRpc("business_reject_order", orderId, {
    p_reason: reason ?? null,
  });
  if ("ok" in r) {
    try { await notifyCustomer(orderId, "rejected"); }
    catch (err) { console.error("[adminReject] notifyCustomer:", err); }
  }
  return r;
}

export async function adminMarkReadyAction(
  orderId: string,
): Promise<OrderActionResult> {
  const r = await adminOrderRpc("business_mark_ready", orderId);
  if ("ok" in r) {
    try { await notifyCustomer(orderId, "ready"); }
    catch (err) { console.error("[adminMarkReady] notifyCustomer:", err); }
  }
  return r;
}

export async function adminMarkDeliveredAction(
  orderId: string,
): Promise<OrderActionResult> {
  const r = await adminOrderRpc("business_mark_delivered", orderId);
  if ("ok" in r) {
    try { await notifyCustomer(orderId, "delivered"); }
    catch (err) { console.error("[adminMarkDelivered] notifyCustomer:", err); }
  }
  return r;
}

// Un rider toma un pedido y desaparece (se le muere el celular, se va a su
// casa). Hasta ahora nadie podía destrabarlo: rider_return_order exige que sea
// el propio rider. Esto lo devuelve al pool para que lo tome otro.
export async function adminReleaseOrderRiderAction(
  orderId: string,
): Promise<OrderActionResult> {
  const r = await adminOrderRpc("admin_release_order_rider", orderId);
  if ("ok" in r) {
    try { await notifyRidersNewPickup(orderId); }
    catch (err) { console.error("[adminReleaseRider] notifyRiders:", err); }
  }
  return r;
}

// Cancelar un pedido ya aceptado. Antes no existía: desde 'preparing' el único
// final posible era 'delivered', así que un pedido que no se podía completar
// quedaba trabado o se marcaba entregado en falso. Si estaba pagado con
// Mercado Pago, adminOrderRpc dispara el reembolso.
export async function adminCancelOrderAction(
  orderId: string,
  reason?: string,
): Promise<OrderActionResult> {
  const r = await adminOrderRpc("admin_cancel_order", orderId, {
    p_reason: reason ?? null,
  });
  if ("ok" in r) {
    try { await notifyCustomer(orderId, "cancelled"); }
    catch (err) { console.error("[adminCancelOrder] notifyCustomer:", err); }
  }
  return r;
}

// Registra una transferencia recibida de un comercio a cuenta de su comisión
// pendiente. En el flujo normal la deuda se cobra sola descontándose del
// marketplace_fee de sus pedidos con Mercado Pago; esto es la vía manual —
// necesaria para los comercios settles_via_platform (donde no hay fee que
// inflar) y para cualquier transferencia suelta.
export async function registerBusinessDepositAction(input: {
  businessId: string;
  amount: number;
  paidAt: string;
  reference?: string;
  notes?: string;
}) {
  await assertAdmin();
  if (!input.amount || input.amount <= 0) {
    return { error: "El monto debe ser positivo." };
  }
  const supabase = getAdminClient();
  const { error } = await supabase.rpc("admin_register_business_deposit", {
    p_business_id: input.businessId,
    p_amount: input.amount,
    p_paid_at: input.paidAt,
    p_reference: input.reference,
    p_notes: input.notes,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/liquidacion");
  return { ok: true } as const;
}

// Registra una transferencia hecha a un rider por los envíos de sus pedidos
// con Mercado Pago. Es la contracara de registerBusinessDepositAction: ahí el
// comercio nos paga, acá le pagamos nosotros al rider.
export async function registerRiderPayoutAction(input: {
  riderId: string;
  amount: number;
  paidAt: string;
  reference?: string;
  notes?: string;
}) {
  await assertAdmin();
  if (!input.amount || input.amount <= 0) {
    return { error: "El monto debe ser positivo." };
  }
  const supabase = getAdminClient();
  const { error } = await supabase.rpc("admin_register_rider_payout", {
    p_rider_id: input.riderId,
    p_amount: input.amount,
    p_paid_at: input.paidAt,
    p_reference: input.reference,
    p_notes: input.notes,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/liquidacion");
  return { ok: true } as const;
}
