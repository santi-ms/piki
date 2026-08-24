import "server-only";
import qrcode from "qrcode-generator";

/**
 * Convierte un texto en el `d` de un <path> SVG con el dibujo del QR.
 *
 * Devolvemos el path y no el <svg> armado (la librería tiene createSvgTag)
 * para no tener que meterlo con dangerouslySetInnerHTML: así el color, el
 * tamaño y las clases los pone quien lo dibuja, como cualquier otro ícono.
 *
 * Va en el servidor a propósito. El QR de un comercio no cambia nunca —es su
 * URL— así que calcularlo en el navegador sería mandar la librería entera a
 * cada teléfono para dibujar algo que ya sabíamos.
 *
 * Nivel de corrección Q (25%): el cartel va pegado en un mostrador, con grasa,
 * sol y roces. Con L (7%) una esquina rayada lo vuelve ilegible. Nuestras URLs
 * son cortas (piki.ar/comercio/algo), así que subir a Q casi no agranda la
 * cuadrícula.
 */
export function qrPath(texto: string): { d: string; modulos: number } {
  const qr = qrcode(0, "Q");
  qr.addData(texto);
  qr.make();

  const modulos = qr.getModuleCount();
  const partes: string[] = [];
  for (let fila = 0; fila < modulos; fila++) {
    for (let col = 0; col < modulos; col++) {
      // Un cuadradito de 1x1 por módulo negro, en coordenadas de módulo. El
      // viewBox después lo escala al tamaño que haga falta sin perder nitidez:
      // es vectorial, se puede imprimir en A4 o en una etiqueta.
      if (qr.isDark(fila, col)) partes.push(`M${col} ${fila}h1v1h-1z`);
    }
  }

  return { d: partes.join(""), modulos };
}
