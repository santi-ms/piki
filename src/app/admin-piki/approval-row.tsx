"use client";

import { useTransition } from "react";
import { setBusinessStatusAction, setRiderStatusAction } from "./actions";
import { Loader2 } from "@/components/icons";
import type { Database } from "@/lib/supabase/types";

type BizStatus = Database["public"]["Enums"]["business_status"];
type RiderStatus = Database["public"]["Enums"]["rider_status"];

export function ApprovalRow({
  kind,
  id,
  onApprove,
  onReject,
}: {
  kind: "business" | "rider";
  id: string;
  onApprove: BizStatus | RiderStatus;
  onReject: BizStatus | RiderStatus;
}) {
  const [pending, start] = useTransition();

  const run = (status: BizStatus | RiderStatus) => {
    start(async () => {
      if (kind === "business") {
        await setBusinessStatusAction(id, status as BizStatus);
      } else {
        await setRiderStatusAction(id, status as RiderStatus);
      }
    });
  };

  return (
    <div className="flex gap-2 shrink-0">
      <button
        type="button"
        disabled={pending}
        onClick={() => run(onReject)}
        className="px-4 py-2 rounded-full text-label-md font-semibold border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
      >
        Rechazar
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(onApprove)}
        className="px-4 py-2 rounded-full text-label-md font-bold bg-primary text-on-primary inline-flex items-center gap-1 hover:opacity-95 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-3.5 animate-spin" />}
        Aprobar
      </button>
    </div>
  );
}
