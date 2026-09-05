"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { sendEmail } from "@/lib/email/send";
import { riderSubmittedEmail } from "@/lib/email/templates";
import { errorLegible } from "@/lib/errores-legibles";
import {
  notifyCustomer,
  notifyBusinessRiderClaimed,
  notifyBusinessOwnerRiderReturned,
  notifyBusinessRiderArrived,
  notifyRidersNewPickup,
} from "@/lib/push/notifications";
import type { Database } from "@/lib/supabase/types";

type VehicleType = Database["public"]["Enums"]["vehicle_type"];
type Availability = Database["public"]["Enums"]["rider_availability"];

export type RegisterRiderInput = {
  dni: string;
  vehicle_type: VehicleType;
  vehicle_plate?: string;
  dni_front_url: string;
  dni_back_url: string;
  license_url?: string;
  vehicle_photo_url?: string;
  city_slug: string;
  /** Slug de la empresa de mandados (tabla fleets), si el cadete es de una. */
  fleet_slug?: string;
};

export async function registerRiderAction(input: RegisterRiderInput) {
  if (!input.dni) return { error: "Ingresá tu DNI." };
  if (!input.dni_front_url || !input.dni_back_url) {
    return { error: "Subí frente y dorso del DNI." };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("register_as_rider", {
    p_dni: input.dni,
    p_vehicle_type: input.vehicle_type,
    p_vehicle_plate: input.vehicle_plate,
    p_dni_front_url: input.dni_front_url,
    p_dni_back_url: input.dni_back_url,
    p_license_url: input.license_url,
    p_vehicle_photo_url: input.vehicle_photo_url,
    p_fleet_slug: input.fleet_slug,
  });
  if (error) return { error: error.message };

  // Asignar ciudad al rider (RLS permite update de la propia fila).
  const { data: city } = await supabase
    .from("cities")
    .select("id")
    .eq("slug", input.city_slug)
    .maybeSingle();
  if (city) {
    const { data: userRes } = await supabase.auth.getUser();
    if (userRes.user) {
      await supabase
        .from("riders")
        .update({ city_id: city.id })
        .eq("user_id", userRes.user.id);
    }
  }

  // Fire-and-forget emails: confirmación al rider + alerta interna a Piki.
  const user = await getCurrentUser();
  if (user?.email) {
    const fullName =
      (user.user_metadata?.full_name as string | undefined) ?? user.email;
    const tpl = riderSubmittedEmail(fullName);
    void sendEmail({ to: user.email, ...tpl });
  }

  const PIKI_ADMIN_EMAIL = process.env.PIKI_ADMIN_EMAIL ?? "santinomartins539@gmail.com";
  void sendEmail({
    to: PIKI_ADMIN_EMAIL,
    subject: `[Piki] Nuevo rider para revisar: ${user?.user_metadata?.full_name ?? user?.email ?? "—"}`,
    html: `
      <p>Se registró un nuevo repartidor que requiere revisión:</p>
      <ul>
        <li><strong>Nombre:</strong> ${user?.user_metadata?.full_name ?? "—"}</li>
        <li><strong>Email:</strong> ${user?.email ?? "—"}</li>
        <li><strong>DNI:</strong> ${input.dni}</li>
        <li><strong>Vehículo:</strong> ${input.vehicle_type}${input.vehicle_plate ? ` · ${input.vehicle_plate}` : ""}</li>
      </ul>
      <p>
        <a href="${process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar"}/admin-piki">
          Revisar en el panel →
        </a>
      </p>
    `,
  });

  revalidatePath("/rider");
  return { ok: true } as const;
}

export async function setAvailabilityAction(availability: Availability) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_rider_availability", {
    p_avail: availability,
  });
  if (error) return { error: error.message };
  revalidatePath("/rider");
  return { ok: true } as const;
}

// Heartbeat: mientras el rider tiene la app abierta, esto se llama cada
// cierto tiempo desde el cliente para dejar constancia de que sigue
// presente. Si deja de llegar (cerró la app, se quedó sin batería, perdió
// señal), un cron lo pasa a "offline" solo — ver mark_stale_riders_offline.
// No revalida ni devuelve nada: falla en silencio a propósito, un
// heartbeat perdido no debe mostrarle un error al rider.
export async function touchRiderPresenceAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase
    .from("riders")
    .update({ last_seen_at: new Date().toISOString() })
    .eq("user_id", user.id);
}

export async function claimOrderAction(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rider_claim_order", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  revalidatePath("/rider");
  revalidatePath(`/rider/${orderId}`);
  await Promise.all([
    notifyCustomer(orderId, "claimed"),
    notifyBusinessRiderClaimed(orderId),
  ]);
  return { ok: true } as const;
}

export async function markPickedUpAction(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rider_mark_picked_up", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/rider/${orderId}`);
  revalidatePath("/rider");
  // Entre "un rider tomó tu pedido" y "va en camino" pueden pasar varios
  // minutos de cola en el comercio. Sin este aviso el cliente no tiene forma
  // de saber si el rider llegó a retirarlo.
  await notifyCustomer(orderId, "picked_up");
  return { ok: true } as const;
}

export async function markInTransitAction(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rider_mark_in_transit", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/rider/${orderId}`);
  revalidatePath("/rider");
  await notifyCustomer(orderId, "in_transit");
  return { ok: true } as const;
}

export async function returnOrderAction(orderId: string, reason?: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rider_return_order", {
    p_order_id: orderId,
    p_reason: reason ?? undefined,
  });
  if (error) return { error: error.message };
  revalidatePath("/rider");
  revalidatePath(`/rider/${orderId}`);
  // El cliente también: ya le habíamos avisado que un rider lo había tomado,
  // así que si no le decimos nada queda esperando a alguien que no va a ir.
  await Promise.all([
    notifyCustomer(orderId, "returned"),
    notifyBusinessOwnerRiderReturned(orderId),
    notifyRidersNewPickup(orderId),
  ]);
  return { ok: true } as const;
}

export async function markArrivedAtBusinessAction(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rider_arrived_at_business", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/rider/${orderId}`);
  await notifyBusinessRiderArrived(orderId);
  return { ok: true } as const;
}

export async function markRiderDeliveredAction(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("rider_mark_delivered", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/rider/${orderId}`);
  revalidatePath("/rider");
  await notifyCustomer(orderId, "delivered");
  return { ok: true } as const;
}

// Datos bancarios para cobrar los envíos de Mercado Pago. No existían: había
// que pedirle el alias por WhatsApp cada vez que se liquidaba, y con varios
// repartidores eso es buscar en el chat y arriesgarse a transferirle al alias
// equivocado sin registro de a quién correspondía.
//
// Se guardan en riders (RLS: riders_own_update deja al repartidor editar su
// propia fila). El CBU es opcional porque para transferir alcanza el alias, y
// el titular también: sólo hace falta cuando la cuenta no está a su nombre.
export async function saveRiderPayoutDataAction(input: {
  alias: string;
  cbu?: string;
  holder?: string;
}) {
  const alias = input.alias.trim();
  if (!alias) return { error: "Ingresá tu alias." };
  if (alias.length > 60) return { error: "El alias es demasiado largo." };

  const cbu = (input.cbu ?? "").replace(/\s/g, "");
  // Un CBU tiene 22 dígitos y un CVU también; si escribió algo, que sea válido
  // antes de guardarlo, porque un dígito de menos manda la plata a la nada.
  if (cbu && !/^\d{22}$/.test(cbu)) {
    return { error: "El CBU/CVU tiene que tener 22 números." };
  }

  const supabase = await createClient();
  const user = await getCurrentUser();
  if (!user) return { error: "Iniciá sesión de nuevo." };

  const { error } = await supabase
    .from("riders")
    .update({
      payout_alias: alias,
      payout_cbu: cbu || null,
      payout_holder: (input.holder ?? "").trim() || null,
    })
    .eq("user_id", user.id);
  if (error) return { error: error.message };

  revalidatePath("/rider/ganancias");
  return { ok: true } as const;
}

/**
 * El rider suspendido por inactividad pide que le devuelvan la cuenta.
 *
 * No la reactiva: deja el pedido anotado para que Piki lo mire. Reactivar solo
 * al que toca el botón sería lo mismo que no suspender a nadie.
 */
export async function pedirReactivacionAction() {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("rider_pedir_reactivacion");
  if (error) return { error: errorLegible(error, "rider:reactivacion") };

  const r = data as { ok?: boolean; error?: string; ya_pedido?: boolean } | null;
  if (!r?.ok) return { error: r?.error ?? "No pudimos enviar el pedido." };

  revalidatePath("/rider");
  return { ok: true as const, yaPedido: Boolean(r.ya_pedido) };
}
