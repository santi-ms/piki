import Link from "next/link";
import { redirect } from "next/navigation";
import { Store } from "@/components/icons";
import { getMyBusinesses } from "@/lib/owner-queries";

export default async function AdminIndexPage() {
  const businesses = await getMyBusinesses();
  if (businesses.length === 1) redirect(`/admin/${businesses[0].slug}`);

  if (businesses.length === 0) {
    return (
      <div className="px-6 py-16 max-w-md mx-auto text-center">
        <div className="size-20 mx-auto rounded-full bg-primary-container/30 flex items-center justify-center mb-4">
          <Store className="size-9 text-primary" />
        </div>
        <h1 className="text-headline-lg font-bold mb-2">
          Sumá tu comercio a Piki
        </h1>
        <p className="text-body-md text-on-surface-variant mb-6">
          Completá un formulario corto y nuestro equipo lo revisa antes de
          activarlo.
        </p>
        <Link
          href="/admin/nuevo"
          className="inline-block bg-primary text-on-primary px-6 py-3 rounded-full font-semibold"
        >
          Empezar
        </Link>
      </div>
    );
  }

  return (
    <div className="px-6 py-12 max-w-3xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-6">Tus comercios</h1>
      <ul className="space-y-3">
        {businesses.map((b) => (
          <li key={b.id}>
            <Link
              href={`/admin/${b.slug}`}
              className="block bg-surface-container-lowest rounded-2xl p-5 shadow-card hover:-translate-y-0.5 transition-transform"
            >
              <p className="text-body-md font-semibold">{b.name}</p>
              <p className="text-body-sm text-on-surface-variant">
                Estado: {b.is_open_now ? "Abierto" : "Cerrado"}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
