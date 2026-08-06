import { getAdminClient } from "@/lib/supabase/admin";
import { formatDateTimeAR } from "@/lib/utils";

export const metadata = { title: "Lista de espera · Piki Admin" };

type Fila = {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  created_at: string;
  city_id: string;
};

export default async function ListaDeEsperaPage() {
  const supabase = getAdminClient();

  const [{ data: cities }, { data: anotados }] = await Promise.all([
    supabase.from("cities").select("id, name, is_pre_launch").order("name"),
    // Los tipos generados todavía no incluyen esta tabla; el shape va en <Fila>.
    supabase
      .from("city_waitlist" as never)
      .select("id, full_name, phone, email, created_at, city_id")
      .order("created_at", { ascending: false })
      .returns<Fila[]>(),
  ]);

  const porCiudad = new Map<string, Fila[]>();
  for (const a of anotados ?? []) {
    const lista = porCiudad.get(a.city_id) ?? [];
    lista.push(a);
    porCiudad.set(a.city_id, lista);
  }

  // Primero las que más gente esperando tienen: es el orden en el que conviene
  // mirar dónde abrir.
  const grupos = (cities ?? [])
    .map((c) => ({ ...c, filas: porCiudad.get(c.id) ?? [] }))
    .filter((g) => g.filas.length > 0 || g.is_pre_launch)
    .sort((a, b) => b.filas.length - a.filas.length);

  const total = anotados?.length ?? 0;

  return (
    <div>
      <h1 className="text-headline-lg font-bold mb-1">Lista de espera</h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Gente que pidió que le avisemos cuando Piki abra en su ciudad. Se anotan
        solos desde el selector de ciudad de la app.
      </p>

      {total === 0 ? (
        <div className="bg-surface-container rounded-2xl p-8 text-center">
          <p className="text-body-md text-on-surface-variant">
            Todavía no se anotó nadie.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {grupos.map((g) => (
            <section key={g.id}>
              <div className="flex items-baseline gap-3 mb-3">
                <h2 className="text-title-lg font-bold text-on-surface">{g.name}</h2>
                <span className="text-body-sm text-on-surface-variant">
                  {g.filas.length}{" "}
                  {g.filas.length === 1 ? "anotado" : "anotados"}
                </span>
              </div>

              {g.filas.length === 0 ? (
                <p className="text-body-sm text-on-surface-variant bg-surface-container rounded-xl px-4 py-3">
                  Nadie todavía.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-outline-variant/40">
                  <table className="w-full text-body-sm">
                    <thead className="bg-surface-container text-on-surface-variant">
                      <tr>
                        <th className="text-left font-semibold px-4 py-2.5">Nombre</th>
                        <th className="text-left font-semibold px-4 py-2.5">WhatsApp</th>
                        <th className="text-left font-semibold px-4 py-2.5">Email</th>
                        <th className="text-left font-semibold px-4 py-2.5">Se anotó</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.filas.map((f) => (
                        <tr
                          key={f.id}
                          className="border-t border-outline-variant/30"
                        >
                          <td className="px-4 py-2.5 text-on-surface">{f.full_name}</td>
                          <td className="px-4 py-2.5">
                            <a
                              href={`https://wa.me/${waNumero(f.phone)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary font-semibold"
                            >
                              {f.phone}
                            </a>
                          </td>
                          <td className="px-4 py-2.5 text-on-surface-variant">
                            {f.email ?? "—"}
                          </td>
                          <td className="px-4 py-2.5 text-on-surface-variant">
                            {formatDateTimeAR(f.created_at, {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

// La RPC guarda sólo dígitos. Para el link de WhatsApp hace falta el 549
// adelante, salvo que la persona ya lo haya escrito.
function waNumero(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.startsWith("549")) return d;
  if (d.startsWith("54")) return `549${d.slice(2)}`;
  return `549${d.replace(/^0/, "")}`;
}
