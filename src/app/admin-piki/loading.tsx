export default function AdminPikiLoading() {
  return (
    <div role="status" aria-label="Cargando sección" className="space-y-6">
      <p className="text-body-sm text-on-surface-variant">Cargando sección…</p>
      <div aria-hidden="true" className="space-y-6 motion-safe:animate-pulse">
        <div className="h-8 w-48 max-w-full rounded-lg bg-surface-container" />
        <div className="rounded-2xl bg-surface-container-lowest p-4 space-y-4 shadow-card">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="flex gap-4 border-b border-outline-variant/40 pb-4 last:border-0 last:pb-0">
              <div className="h-4 w-1/3 rounded bg-surface-container" />
              <div className="h-4 flex-1 rounded bg-surface-container-low" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
