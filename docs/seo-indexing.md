# SEO + Indexación — Hacer que Google encuentre Piki

## Lo que ya está hecho del lado código

- ✅ `metadataBase` apuntando a `https://piki.ar`
- ✅ Title con keywords ("Piki — Delivery en Oberá, Misiones")
- ✅ Descripción expandida con keywords (delivery, oberá, comida, farmacia, etc.)
- ✅ Keywords meta tag con variantes ("piki", "piki delivery", "piki oberá", etc.)
- ✅ OG tags para que se vea linda preview al compartir en WhatsApp/Instagram
- ✅ Twitter Card
- ✅ JSON-LD structured data (Organization + LocalBusiness para Oberá)
- ✅ `robots.txt` con sitemap apuntando bien
- ✅ `sitemap.xml` dinámico (incluye landing + páginas estáticas + comercios)
- ✅ `canonical` URL para evitar duplicate content

## Lo que tenés que hacer vos (~10 min)

### Paso 1: Google Search Console (lo más importante)

1. Abrí https://search.google.com/search-console/welcome
2. Logueate con `santinomartins539@gmail.com` (la misma de Vercel/Google Cloud)
3. **"Agregar propiedad"** → elegí **"Prefijo de URL"** → poné `https://piki.ar`
4. Verificación por DNS o HTML:

   **Opción A — Meta tag (más fácil)**:
   - Te da un `meta name="google-site-verification"` con un value
   - Copiás solo el VALUE
   - En Vercel: Settings → Environment Variables → Add
     - Key: `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`
     - Value: el value que te dio Google
     - Environments: Production
   - Redeploy
   - Volvés a Search Console → "Verificar"

   **Opción B — DNS** (más confiable a largo plazo):
   - Te da un TXT record para agregar a tu DNS de piki.ar
   - Cuando agregues el TXT, verificación queda permanente aunque cambies de host

5. **Una vez verificado**: en Search Console → Sitemaps → "Agregar sitemap" → poné `sitemap.xml`
   → Google va a empezar a crawlear el sitemap.

### Paso 2: Solicitar indexación inmediata de la home

En Search Console:
1. Barra de búsqueda arriba → poné `https://piki.ar`
2. Te muestra "URL no está en Google" (por ahora)
3. Botón **"Solicitar indexación"**
4. Google la pone en cola — suele indexar en 24-48hs

Repetí para `/inicio` y `/sobre` también (las páginas más importantes).

### Paso 3: Bing Webmaster Tools (opcional pero útil)

Bing es el que usás Edge por default. Para que Bing también te encuentre:

1. https://www.bing.com/webmasters
2. Login con cuenta Microsoft (podés usar la misma Gmail)
3. **Import desde Google Search Console** — hace todo el setup en 1 click si ya hiciste el paso 1
4. Listo

### Paso 4: Backlinks (para ranking real)

El indexing no es ranking. Para subir en Google necesitás señales — la principal es **otros sitios linkeando a piki.ar**. Acciones gratis:

- **Tu Instagram, Facebook**: agregá `piki.ar` en la bio. Meta tiene mucho peso para Google ahora.
- **Google Maps / Google Business Profile**: creá una ficha "Piki" como negocio local en Oberá. Esto te lleva a aparecer en búsquedas locales y mapas → 2x boost SEO.
- **Directorios locales argentinos**: ahí también podés sumarte sin costo (Páginas Amarillas, etc.).
- **Posts en redes pidiendo que la gente comparta el link**.

### Paso 5: Google Business Profile (clave para "delivery oberá")

Esto es **separate** de Search Console pero igual importante:

1. https://business.google.com/
2. Crear ficha para Piki
3. Categoría: "Servicio de entrega"
4. Dirección: la de tu domicilio fiscal o "área de servicio" (Oberá, Misiones)
5. Área de servicio: Oberá + alrededores
6. Sitio web: piki.ar
7. Horarios
8. Foto de portada
9. Te van a mandar una postal a tu domicilio físico con un PIN para verificar (~7-15 días). Eso es lo que les hace creer que sos un negocio real.

Una vez verificada, te aparece en:
- "delivery oberá" → primer resultado con mapa
- "piki oberá" → primer resultado con info enriquecida (foto, dirección, horarios)
- Google Maps cuando alguien busque comida en Oberá

**Esto es lo que más mueve la aguja para tu caso.**

## Timeline realista

- **48 hs**: home de piki.ar empieza a aparecer si buscás `piki.ar`
- **1 semana**: aparece por "piki oberá" si Google ya indexó
- **2-4 semanas**: aparece por "delivery oberá"
- **2-3 meses**: aparece bien por "piki" solo (es muy competitivo, necesita contenido + backlinks)

## ⚠️ Lo más realista para arrancar

Si querés tráfico inmediato, **no esperes a SEO** — usá las **Meta Ads** que ya estamos preparando. SEO es maratón (3-6 meses), las ads son sprint (24 horas).

SEO se construye en paralelo, en background. No bloqueés el lanzamiento esperando estar en Google.
