import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-card max-w-md w-full text-center">
        <p className="text-headline-xl font-black text-primary mb-1">404</p>
        <h1 className="text-headline-lg font-bold mb-2">Página no encontrada</h1>
        <p className="text-body-md text-on-surface-variant mb-5">
          Esta dirección no existe o el link expiró.
        </p>
        <Link
          href="/"
          className="inline-block bg-primary text-on-primary font-bold px-5 py-3 rounded-full"
        >
          Volver al inicio
        </Link>
      </div>
    </div>
  );
}
