"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Loader2 } from "@/components/icons";
import { toggleOpenAction } from "../actions";

// Sticky red banner shown on the admin dashboard when an approved business
// is closed. Closed status is easy to forget about (the small toggle lives
// in the header), so we surface a hard-to-miss CTA to reopen.
export function ClosedBanner({
  slug,
  businessId,
}: {
  slug: string;
  businessId: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const open = () => {
    startTransition(async () => {
      const r = await toggleOpenAction(slug, businessId, true);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success("Tu comercio ya está abierto");
      router.refresh();
    });
  };

  return (
    <section className="sticky top-2 z-20 bg-error text-on-error rounded-2xl px-4 py-3 mb-4 shadow-card flex items-center gap-3">
      <span
        className="size-3 rounded-full bg-on-error/90 shrink-0 animate-pulse"
        aria-hidden
      />
      <div className="flex-1 min-w-0">
        <p className="text-body-md font-bold leading-tight">
          Estás cerrado
        </p>
        <p className="text-body-sm leading-tight opacity-90">
          Los clientes no pueden hacerte pedidos. Tocá el botón para abrir.
        </p>
      </div>
      <button
        type="button"
        onClick={open}
        disabled={pending}
        className="shrink-0 bg-on-error text-error font-bold px-5 py-2.5 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Abrir comercio
      </button>
    </section>
  );
}
