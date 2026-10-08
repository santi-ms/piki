import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import "./prototipo.css";

// La tipografía del prototipo se carga sólo acá: el resto del sitio sigue con
// Inter hasta que se decida si este diseño reemplaza la home.
//
// Bricolage Grotesque y no otra de las de siempre: se puede angostar (eje
// wdth) como un cartel pintado a mano y tiene trampas de tinta que le dan una
// imperfección cálida. Con opsz el navegador ajusta el dibujo solo según el
// tamaño, así el mismo archivo sirve para títulos enormes y para texto chico.
const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
  variable: "--font-proto",
  display: "swap",
});

export const metadata: Metadata = {
  title: { absolute: "Piki · Prototipo de inicio" },
  // Es un borrador para comparar con la home actual: que Google no lo indexe
  // ni lo muestre en vez de la página de verdad.
  robots: { index: false, follow: false },
};

export default function PrototipoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`${bricolage.variable} proto`}>{children}</div>;
}
