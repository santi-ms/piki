"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { toggleOpenAction } from "../actions";
import { Loader2 } from "@/components/icons";

export function ToggleOpen({
  slug,
  businessId,
  isOpen,
}: {
  slug: string;
  businessId: string;
  isOpen: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const onClick = () => {
    startTransition(async () => {
      const next = !isOpen;
      const r = await toggleOpenAction(slug, businessId, next);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(
        next ? "Tu comercio ya está abierto" : "Tu comercio está cerrado",
      );
      router.refresh();
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={isOpen}
      className={`w-full sm:w-auto group flex items-center gap-4 rounded-2xl shadow-card px-5 py-4 transition-colors ${
        isOpen
          ? "bg-success/15 border border-outline-variant/40"
          : "bg-error-container border border-outline-variant/40"
      } disabled:opacity-60`}
    >
      <span
        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
          isOpen ? "bg-success" : "bg-error"
        }`}
        aria-hidden
      >
        <span
          className={`inline-block size-6 rounded-full bg-surface-container-lowest shadow transform transition-transform ${
            isOpen ? "translate-x-7" : "translate-x-1"
          }`}
        />
      </span>
      <span className="flex-1 text-left min-w-0">
        <span
          className={`block text-body-md font-bold ${
            isOpen ? "text-success" : "text-on-error-container"
          }`}
        >
          {isOpen ? "Abierto · recibís pedidos" : "Cerrado · sin pedidos"}
        </span>
        <span className="block text-label-md text-on-surface-variant">
          {isOpen
            ? "Tocá para pausar nuevos pedidos."
            : "Tocá para empezar a recibir pedidos."}
        </span>
      </span>
      {pending ? (
        <Loader2 className="size-5 animate-spin text-on-surface-variant" />
      ) : null}
    </button>
  );
}
