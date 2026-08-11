// Normalización de teléfonos argentinos a E.164 y a link de WhatsApp.
//
// El código de área de Misiones tiene 4 dígitos (3751 Eldorado, 3755 Oberá, 3772 Paso de los Libres).
// Para WhatsApp los móviles argentinos van como +549<area><número>, sin el 15.

export const VACIO = { e164: '', whatsapp: '', waLink: '', waConfianza: '', area: '' };

// Códigos de área relevantes: Misiones + los grandes centros, para detectar números foráneos.
export const AREAS = new Set([
  '3751', '3755', '3757', '3758', '3743', '3772', '3777', '3764', '376', // Misiones y NEA
  '11', '221', '223', '261', '264', '299', '341', '351', '381', '387', '388',
]);

// Códigos de las zonas donde opera Piki. Lo que cae fuera es un número de otra
// provincia: casi siempre un dato viejo o un dueño que no vive acá.
//
// Antes esto se llamaba AREAS_MISIONES y sólo tenía las de esa provincia, así
// que al abrir Paso de los Libres (3772, Corrientes) todos sus teléfonos daban
// "foráneo" y se caían de la lista de contacto.
export const AREAS_LOCALES = new Set([
  '3751', '3755', '3757', '3758', '3743', '3764', '376', // Misiones
  '3772', '3777', // Corrientes: Paso de los Libres y Goya
]);

// Todo número nacional argentino es área + abonado = 10 dígitos. El "15" que se intercala
// entre ambos marca móvil, pero Google lo omite más o menos la mitad de las veces, así que
// su ausencia NO prueba que sea fijo. Devolvemos esa incertidumbre en `waConfianza`.
//
// Google Maps expone el teléfono de dos formas según de dónde se lo lea:
//   - scraping del DOM (`data-item-id="phone:tel:"`) → nacional crudo, "0375115366925"
//   - API / Apify (`phone`)                          → internacional, "+54 9 3751 36-6925"
// Las dos marcan el móvil, una con el 15 y la otra con el 9. Acá se contemplan ambas.
export function normalizarTelefono(raw) {
  if (!raw) return { ...VACIO };
  const teniaNueve = /^\+?54\s*9\s*\d/.test(raw.trim()) && raw.replace(/\D/g, '').length >= 12;
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('54')) d = d.slice(2);
  if (d.startsWith('9')) d = d.slice(1);
  d = d.replace(/^0/, '');

  // Códigos de área de 2 (11), 3 (376, 351…) o 4 (3751, 3755…) dígitos.
  let conQuince = false;
  if (d.length === 12) {
    for (const n of [4, 3, 2]) {
      if (d.slice(n, n + 2) === '15') {
        d = d.slice(0, n) + d.slice(n + 2);
        conQuince = true;
        break;
      }
    }
  }
  if (d.length !== 10) return { ...VACIO };

  const area = [4, 3, 2].find((n) => AREAS.has(d.slice(0, n))) ?? 0;
  const esMovilSeguro = conQuince || teniaNueve;
  return {
    e164: `+54${d}`,
    whatsapp: `+549${d}`,
    waLink: `https://wa.me/549${d}`,
    // "alta" = Google lo listó como móvil. "media" = no se puede saber; el link puede no existir.
    waConfianza: esMovilSeguro ? 'alta' : 'media',
    area: area ? d.slice(0, area) : '',
  };
}
