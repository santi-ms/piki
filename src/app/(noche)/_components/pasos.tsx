/**
 * Los tres pasos para empezar. Son una secuencia de verdad (no se sube el menú
 * antes de darse de alta), así que van numerados y unidos por un tramo de
 * línea de cada número al siguiente. Con movimiento, cada tramo se llena a
 * medida que se baja y el número se prende cuando le llega la línea (ver
 * animaciones.tsx). Sin JavaScript se ve todo lleno.
 */
export function Pasos({
  titulo,
  pasos,
}: {
  titulo: string;
  pasos: { titulo: string; texto: string }[];
}) {
  return (
    <section id="como-funciona" className="s-pasos" aria-labelledby="pasos-titulo">
      <h2 id="pasos-titulo" className="d s-h2 s-pasos-titulo">
        {titulo}
      </h2>
      <ol className="s-pasos-lista">
        {pasos.map((p, i) => (
          <li key={p.titulo} className="s-paso">
            <span className="s-paso-n" aria-hidden="true">
              {i + 1}
            </span>
            {i < pasos.length - 1 && (
              <span className="s-paso-tramo" aria-hidden="true">
                <span className="s-paso-relleno" />
              </span>
            )}
            <h3 className="d s-paso-titulo">{p.titulo}</h3>
            <p>{p.texto}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
