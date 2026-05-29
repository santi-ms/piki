"use client";

import { useTransition, useState } from "react";
import { approveBusinessAction, rejectBusinessAction } from "./actions";

export function ApproveButtons({
  businessId,
  businessName,
}: {
  businessId: string;
  businessName: string;
}) {
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState<"approved" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (done === "approved") {
    return (
      <p className="text-green-600 font-semibold text-sm">
        ✓ Aprobado — se envió email a {businessName}
      </p>
    );
  }
  if (done === "rejected") {
    return (
      <p className="text-red-600 font-semibold text-sm">
        ✕ Rechazado — se envió email a {businessName}
      </p>
    );
  }

  return (
    <div className="flex gap-3 pt-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const r = await approveBusinessAction(businessId);
            if ("error" in r) setError(r.error);
            else setDone("approved");
          });
        }}
        className="bg-green-600 text-white font-bold px-4 py-2 rounded-full text-sm disabled:opacity-60"
      >
        {pending ? "..." : "✓ Aprobar"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(`¿Rechazar el comercio "${businessName}"?`)) return;
          startTransition(async () => {
            const r = await rejectBusinessAction(businessId);
            if ("error" in r) setError(r.error);
            else setDone("rejected");
          });
        }}
        className="bg-red-100 text-red-700 font-bold px-4 py-2 rounded-full text-sm disabled:opacity-60"
      >
        ✕ Rechazar
      </button>
      {error && <p className="text-red-500 text-sm self-center">{error}</p>}
    </div>
  );
}
