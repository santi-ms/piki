/**
 * Qué hay que tener a mano para registrarse. Es la única sección clara de la
 * página: se lee como la hoja que te dan para completar, y corta la noche
 * justo antes de las preguntas.
 */
export function Requisitos({
  titulo,
  intro,
  items,
}: {
  titulo: string;
  intro: string;
  items: { titulo: string; texto: string }[];
}) {
  return (
    <section className="s-req" aria-labelledby="req-titulo">
      <div className="s-req-cab">
        <h2 id="req-titulo" className="d s-h2">
          {titulo}
        </h2>
        <p>{intro}</p>
      </div>
      <ul className="s-req-lista">
        {items.map((it) => (
          <li key={it.titulo}>
            <span className="s-req-casilla" aria-hidden="true" />
            <div>
              <strong>{it.titulo}</strong>
              <p>{it.texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
