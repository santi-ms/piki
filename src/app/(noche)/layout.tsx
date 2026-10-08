import { bricolage } from "../_noche/fuente";
import "../_noche/noche.css";
import "./sumate.css";

/**
 * Páginas públicas que ya pasaron al diseño nuevo (el del prototipo de la
 * home). Viven en su propio grupo para no heredar el encabezado y el pie del
 * diseño anterior: cada página trae los suyos.
 */
export default function NocheLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`${bricolage.variable} proto`}>{children}</div>;
}
