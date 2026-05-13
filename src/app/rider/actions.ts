"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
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

export async function registerRiderAction(_prev: unknown, formData: FormData) {
  const dni = String(formData.get("dni") ?? "").trim();
  const vehicle_type = String(formData.get("vehicle_type") ?? "moto") as VehicleType;
  const vehicle_plate = String(formData.get("vehicle_plate") ?? "").trim();

  if (!dni) return { error: "Ingresá tu DNI." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("register_as_rider", {
    p_dni: dni,
    p_vehicle_type: vehicle_type,
    p_vehicle_plate: vehicle_plate || undefined,
  });
  if (error) return { error: error.message };

  revalidatePath("/rider");
  redirect("/rider");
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
  await Promise.all([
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
