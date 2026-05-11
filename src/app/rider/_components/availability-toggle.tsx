"use client";

import { useTransition } from "react";
import { setAvailabilityAction } from "../actions";
import { Loader2 } from "@/components/icons";

export function AvailabilityToggle({ current }: { current: string }) {
  const [pending, startTransition] = useTransition();
  const isOnline = current === "online" || current === "on_delivery";

  return (
    <button
      type="button"
      disabled={pending || current === "on_delivery"}
      onClick={() =>
        startTransition(async () => {
          await setAvailabilityAction(isOnline ? "offline" : "online");
        })
      }
      className={`px-4 py-2 rounded-full text-body-sm font-semibold flex items-center gap-2 ${
        isOnline
          ? "bg-success/15 text-success"
          : "bg-surface-container text-on-surface-variant"
      } disabled:opacity-60`}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      <span
        className={`size-2 rounded-full ${
          isOnline ? "bg-success" : "bg-on-surface-variant"
        }`}
      />
      {current === "on_delivery"
        ? "En entrega"
        : isOnline
        ? "Disponible"
        : "Offline"}
    </button>
  );
}
