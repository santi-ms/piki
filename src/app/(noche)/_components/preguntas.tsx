/**
 * Preguntas frecuentes con <details>: se abren sin JavaScript, el navegador
 * las encuentra con Ctrl+F aunque estén cerradas y los lectores de pantalla
 * ya saben anunciarlas.
 */
export function Preguntas({
  titulo,
  items,
}: {
  titulo: string;
  items: { q: string; a: React.ReactNode }[];
}) {
  return (
    <section className="s-faq" aria-labelledby="faq-titulo">
      <h2 id="faq-titulo" className="d s-h2">
        {titulo}
      </h2>
      <div className="s-faq-lista">
        {items.map((it) => (
          <details key={it.q} className="s-faq-item">
            <summary>
              <span>{it.q}</span>
              <span className="s-faq-mas" aria-hidden="true" />
            </summary>
            <div className="s-faq-respuesta">{it.a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
