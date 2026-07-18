"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Json } from "@/lib/supabase/types";
import { updatePlatformSettingAction } from "./actions";
import { formatDateTimeAR } from "@/lib/utils";

type Kind = "number" | "string" | "json";

function detectKind(v: Json): Kind {
  if (typeof v === "number") return "number";
  if (typeof v === "string") return "string";
  return "json";
}

function toEditable(v: Json, kind: Kind): string {
  if (kind === "number") return String(v ?? 0);
  if (kind === "string") return typeof v === "string" ? v : String(v ?? "");
  return JSON.stringify(v, null, 2);
}

function toJsonString(input: string, kind: Kind): string {
  if (kind === "number") {
    const n = Number(input);
    if (!Number.isFinite(n)) throw new Error("Número inválido.");
    return JSON.stringify(n);
  }
  if (kind === "string") return JSON.stringify(input);
  // Validate parsing here so we surface a clean error before hitting the server.
  JSON.parse(input);
  return input;
}

export function SettingsForm({
  settingKey,
  value,
  description,
  updatedAt,
}: {
  settingKey: string;
  value: Json;
  description: string | null;
  updatedAt: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const kind = useMemo<Kind>(() => detectKind(value), [value]);
  const [draft, setDraft] = useState(() => toEditable(value, kind));

  const submit = () => {
    setError(null);
    let payload: string;
    try {
      payload = toJsonString(draft, kind);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Valor inválido.";
      setError(msg);
      toast.error(msg);
      return;
    }
    startTransition(async () => {
      const r = await updatePlatformSettingAction({
        key: settingKey,
        value: payload,
      });
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        setError(msg);
        toast.error(msg);
      } else {
        toast.success("Configuración guardada");
        router.refresh();
      }
    });
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-body-md font-semibold">{settingKey}</p>
        <span className="text-label-md text-on-surface-variant">
          {formatDateTimeAR(updatedAt, {
            dateStyle: "short",
            timeStyle: "short",
          })}
        </span>
      </div>
      {description && (
        <p className="text-body-sm text-on-surface-variant">{description}</p>
      )}

      {kind === "number" ? (
        <input
          type="number"
          value={draft}
          step="any"
          onChange={(e) => setDraft(e.target.value)}
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      ) : kind === "string" ? (
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      ) : (
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={Math.min(12, Math.max(4, draft.split("\n").length))}
          spellCheck={false}
          className="w-full font-mono text-label-md bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 resize-y"
        />
      )}

      {error && <p className="text-body-sm text-error">{error}</p>}

      <div className="flex justify-end">
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-primary text-on-primary disabled:opacity-60"
        >
          {pending ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
