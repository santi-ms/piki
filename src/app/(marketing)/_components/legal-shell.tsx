export function LegalShell({
  title,
  updatedAt,
  children,
}: {
  title: string;
  updatedAt?: string;
  children: React.ReactNode;
}) {
  return (
    <main className="max-w-3xl mx-auto px-6 py-10">
      <h1 className="text-headline-xl font-bold mb-2">{title}</h1>
      {updatedAt && (
        <p className="text-label-md text-on-surface-variant mb-8">
          Última actualización: {updatedAt}
        </p>
      )}
      <div className="prose-piki space-y-6 text-body-md">{children}</div>
    </main>
  );
}
