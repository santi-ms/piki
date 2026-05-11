"use client";

import { useTransition } from "react";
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
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await toggleOpenAction(slug, businessId, !isOpen);
        })
      }
      className={`px-4 py-2 rounded-full text-body-sm font-semibold flex items-center gap-2 ${
        isOpen
          ? "bg-success/15 text-success"
          : "bg-error-container text-on-error-container"
      } disabled:opacity-60`}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      <span
        className={`size-2 rounded-full ${
          isOpen ? "bg-success" : "bg-error"
        }`}
      />
      {isOpen ? "Abierto" : "Cerrado"}
    </button>
  );
}
