import Link from "next/link";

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
    <div className="min-h-dvh bg-background">
      <header className="px-6 py-5 border-b border-outline-variant/40">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <Link href="/" className="text-headline-md text-primary font-black">
            Piki
          </Link>
          <Link
            href="/inicio"
            className="text-body-sm font-semibold text-primary hover:underline"
          >
            Abrir Piki
          </Link>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-6 py-10">
        <h1 className="text-headline-xl font-bold mb-2">{title}</h1>
        {updatedAt && (
          <p className="text-label-md text-on-surface-variant mb-8">
            Última actualización: {updatedAt}
          </p>
        )}
        <div className="prose-piki space-y-6 text-body-md">{children}</div>
      </main>
    </div>
  );
}
