import { Bricolage_Grotesque } from "next/font/google";

// La tipografía del diseño nuevo se carga sólo en las páginas que lo usan: el
// resto del sitio sigue con Inter.
//
// Bricolage Grotesque y no otra de las de siempre: se puede angostar (eje
// wdth) como un cartel pintado a mano y tiene trampas de tinta que le dan una
// imperfección cálida. Con opsz el navegador ajusta el dibujo solo según el
// tamaño, así el mismo archivo sirve para títulos enormes y para texto chico.
export const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz", "wdth"],
  variable: "--font-proto",
  display: "swap",
});
