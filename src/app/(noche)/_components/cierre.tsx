import Link from "next/link";

/** La última invitación: el título grande, una línea y las dos salidas. */
export function Cierre({
  titulo,
  texto,
  href,
  accion,
}: {
  titulo: string;
  texto: string;
  href: string;
  accion: string;
}) {
  return (
    <section className="s-cierre" aria-labelledby="cierre-titulo">
      <h2 id="cierre-titulo" className="d s-cierre-titulo">
        {titulo}
      </h2>
      <p className="s-cierre-texto">{texto}</p>
      <div className="s-acciones">
        <Link href={href} className="p-btn">
          {accion}
        </Link>
        <Link href="/contacto" className="p-btn p-btn--linea">
          Tengo dudas
        </Link>
      </div>
      <p className="s-letra-chica">Oberá, Misiones</p>
    </section>
  );
}
