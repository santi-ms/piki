import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { SettingsForm } from "./settings-form";

export default async function PlatformSettingsPage() {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from("platform_settings")
    .select("key, value, description, updated_at")
    .order("key");

  return (
    <div className="space-y-6">
      <header className="flex items-baseline justify-between">
        <h1 className="text-headline-lg font-bold">Configuración</h1>
        <Link
          href="/admin-piki"
          className="text-body-sm text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
      </header>

      {error ? (
        <p className="text-body-md bg-error-container text-on-error-container rounded-2xl p-4">
          {error.message}
        </p>
      ) : (data?.length ?? 0) === 0 ? (
        <p className="text-body-md text-on-surface-variant bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
          No hay valores configurados.
        </p>
      ) : (
        <ul className="space-y-3">
          {(data ?? []).map((row) => (
            <li key={row.key}>
              <SettingsForm
                settingKey={row.key}
                value={row.value}
                description={row.description}
                updatedAt={row.updated_at}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
