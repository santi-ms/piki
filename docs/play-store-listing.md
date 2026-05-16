# Piki — Listing para Google Play Store

Material listo para copiar/pegar en Play Console.
Specs oficiales: https://support.google.com/googleplay/android-developer/answer/9866151

---

## Datos básicos

- **App name (30 chars max):** `Piki - Delivery local`
- **Package name:** `ar.piki.app`
- **Default language:** Español (Argentina) — `es-AR`
- **Categoría primaria:** Comida y bebidas
- **Categoría secundaria** (opcional): Compras
- **Tags:** delivery, comida, supermercado, farmacia

---

## Descripción corta (80 chars max)

```
Pedí comida, farmacia y súper a un toque. Repartidores locales, 30 min.
```

(78 chars — sobra 2)

---

## Descripción larga (4000 chars max)

```
Piki es la app de delivery hecha por y para tu ciudad. Pedí lo que necesites desde tu casa — comida, farmacia, supermercado, bebidas, mascotas, regalos, flores — y te lo trae un repartidor del barrio en aproximadamente 30 minutos.

🛵 Lo que tenés en Piki

• Catálogo completo: pedí en restaurantes, farmacias, supermercados y comercios locales.
• Entrega rápida: 30 minutos promedio puerta a puerta.
• Seguimiento en vivo: ves al rider en el mapa desde que retira hasta que llega.
• Pago en efectivo: pagás al rider en el momento, sin tarjetas (próximamente Mercado Pago).
• Sin descargas extra: si abrís Piki desde el browser, también funciona — es PWA + app nativa.

🤝 Comercios reales, comisión justa

A diferencia de las apps grandes que cobran 25-30% al comercio, Piki cobra 8%. Eso significa más plata para los comerciantes de tu ciudad y precios más bajos para vos.

Si tenés un comercio y querés sumarlo, abrís un panel desde la misma app y te activamos en 10 minutos después de revisar tus datos.

🛵 ¿Querés ser rider?

Cobrás por viaje, sin jefes, sin cuotas, sin uniformes. Manejás tu propio tiempo. Te registrás desde la app subiendo tu DNI y licencia.

🔒 Privacidad y seguridad

• Tu información personal solo la ven las partes que necesitan (el comercio donde compraste, el rider que te trae el pedido).
• Documentos sensibles (DNI, licencia) se guardan privados, solo accesibles para nuestro equipo de verificación.
• Sin tracking publicitario, sin venta de datos.

📍 Cobertura

Actualmente operamos en Oberá, Misiones. Estamos sumando ciudades — si querés ser el primero en tu zona, escribinos.

🌟 Soporte directo

Si algo falla, escribinos por el chat de soporte dentro de la app y respondemos. Sin esperas en call centers ni bots.

—

Piki nace de la idea de que el delivery puede ser de tu cuadra. Repartidores locales, comercios locales, plata que se queda en la economía local. Sin las comisiones abusivas de las apps grandes.

Pedí ahora desde piki.ar o instalando la app desde Google Play.
```

(~2200 chars — sobra mucho espacio)

---

## Activos visuales

### Ícono de la app (high-res icon)

- **512 × 512 px**
- PNG sin alpha (sin transparencia, fondo opaco)
- 32-bit PNG
- Sin texto
- Debería ser el logo de Piki sobre fondo naranja `#E85D2D` o sobre fondo blanco/crema

**Sugerencia rápida con Canva/Figma:** un círculo naranja con la "P" o "🛵" centrada blanca, mucho padding.

### Feature graphic

- **1024 × 500 px**
- PNG o JPG sin alpha
- Aparece arriba en tu listing de Play Store

**Sugerencia:** fondo naranja con texto "Piki — Delivery local" + ilustración de moto/bolsa o screenshot.

### Screenshots (mínimo 2, máximo 8)

- Phone screenshots: entre 320 px y 3840 px de lado más largo
- Ratio: entre 1:2 y 2:1
- PNG o JPG sin alpha
- Idealmente 1080 × 1920 (vertical) o 1080 × 2400

**Cuáles sacar (en orden):**

1. `/inicio` (home con catálogo de comercios)
2. Detalle de un comercio (`/comercio/[slug]`)
3. Checkout (`/checkout`)
4. Detalle del pedido con el mapa (`/pedidos/[id]` cuando hay un pedido en in_transit)
5. (Opcional) Panel del rider (`/rider`) — para mostrar el "para repartidores"
6. (Opcional) Panel del comercio (`/admin/[slug]`)

**Cómo sacarlas:**

1. Abrí Chrome DevTools (F12) en piki.ar
2. Toggle device toolbar (Ctrl+Shift+M)
3. Elegí "iPhone 14 Pro" o "Pixel 7" — algo cercano a 1080 × 2400
4. Capturá pantalla con la combinación de tu OS (Win+Shift+S o tijera)

---

## Política de privacidad y términos

- **Política de privacidad URL:** `https://piki.ar/legales/privacidad`
- **Términos y condiciones URL:** `https://piki.ar/legales/terminos`

Ambos ya están publicados.

---

## Data Safety form (Privacy disclosure)

Google va a pedir un formulario detallando qué datos recolectás. Te lo paso resumido para llenarlo rápido:

**Datos recolectados:**
- Email (auth) — obligatorio para la cuenta
- Nombre — obligatorio
- Teléfono — obligatorio (para coordinación)
- Ubicación aproximada (GPS) — opcional, solo para entrega
- Foto de perfil (avatar) — opcional
- DNI/licencia (riders/comercios) — verificación de identidad

**Compartido con terceros:**
- Repartidor recibe nombre y dirección del cliente para la entrega
- Comercio recibe datos del pedido (nombre del cliente, dirección)
- Supabase (proveedor de DB cloud) — hosting cifrado
- Cloudflare (anti-bot) — IP del usuario para verificación

**Cifrado:** Todos los datos viajan por HTTPS. Tokens hashed (bcrypt). DNI/licencia guardados privados.

**Borrado de datos:** El usuario puede pedir borrado desde `Perfil → Soporte`.

---

## Content rating

- Categoría: **Everyone**
- Sin contenido violento, sexual, drogas, apuestas, etc.
- App de servicio

---

## Pricing & distribution

- **Free**
- **Países:** Argentina solamente (por ahora)
- **Contains ads:** No
- **Distribution:** Open distribution / Public

---

## Próximos pasos cuando tengas la cuenta

1. https://play.google.com/console
2. "Create app" → llenar los datos básicos arriba
3. "Generate signed bundle" → subir el `.aab` que genera PWABuilder
4. Llenar "Store listing" con los textos de este archivo
5. Llenar "Data Safety" con la sección de arriba
6. "Submit for review" → 1-7 días
