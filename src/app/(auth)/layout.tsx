import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh flex flex-col bg-background">
      {/* Header naranja igual al app */}
      <header className="bg-primary px-5 pb-4 pt-safe-4">
        <Link
          href="/"
          className="text-headline-lg text-on-primary font-black tracking-tight"
        >
          Piki
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md animate-fade-up">{children}</div>
      </main>
    </div>
  );
}
