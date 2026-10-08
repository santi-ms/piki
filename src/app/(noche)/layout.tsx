import { bricolage } from "../_noche/fuente";
import "../_noche/noche.css";
import "./sumate.css";

/**
 * Las páginas públicas con el diseño nuevo: la home y las de sumar comercios
 * y repartidores. Viven en su propio grupo para no heredar el encabezado y el
 * pie del diseño anterior, que siguen en (marketing): cada página trae los
 * suyos.
 */
export default function NocheLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`${bricolage.variable} proto`}>{children}</div>;
}
