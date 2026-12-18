# Handoff: auditoría de escalabilidad móvil

Documento para pasarle a otra sesión de Claude Code que vaya a ejecutar los arreglos.
Se puede pegar entero como prompt.

---

Vengo de otra sesión donde se corrió una auditoría de escalabilidad de las apps
Android/iOS de Piki. Los arreglos hay que hacerlos acá, porque esa sesión no tiene MCP
de Supabase operativo (la llamada rebota con error de aprobación) y buena parte del
trabajo necesita tocar y verificar contra la base.

## Primero, leé los informes

Están en una rama, no en `main`:

```
git fetch origin claude/piki-app-scalability-oypig9
git show origin/claude/piki-app-scalability-oypig9:docs/escalabilidad-mobile-resumen.md
```

- `docs/escalabilidad-mobile-resumen.md` — resumen ejecutivo, 3 páginas. Leé este.
- `docs/auditoria-escalabilidad-mobile.md` — anexo con los 75 hallazgos, su evidencia y
  la nota del verificador adversarial de cada uno. Para consultar, no para leer entero.

Esa rama tiene **solo documentación** (commits en `docs/`, nada de código ni
migraciones), así que no choca con nada. Está basada en `4f08b08`.

## Qué encontró

Auditoría de 12 agentes: 5 auditores por dimensión, 5 verificadores adversariales cuyo
trabajo era refutar cada hallazgo, síntesis y una pasada de abogado del diablo.

Veredicto: **seguir con Capacitor, no reescribir en nativo.** De 75 hallazgos, cero
exigen abandonarlo y cero quedaron en severidad crítica. La app es piki.ar dentro de un
WebView, así que backend y performance son el mismo problema que la web.

Cubre la superficie que la auditoría anterior (plata, pedidos, seguridad, multiciudad)
no había mirado: shell móvil, push, proyecto iOS e infraestructura.

## Correcciones — leé esto ANTES de trabajar, para no perseguir fantasmas

1. **El hallazgo #1 de esa auditoría es FALSO POSITIVO, ya confirmado contra prod.**
   Decía que `validate_delivery_distance` medía la cobertura contra un punto global de
   Oberá. La definición viva resuelve centro y radio desde `cities` uniendo por
   `businesses.city_id`. El archivo `migrations/12` está obsoleto y la auditoría le
   creyó al `.sql` en vez de a la base. Ya está tachado en los informes.

   Lo único que sobrevive: un comercio con `city_id IS NULL` cae al fallback global de
   Oberá con radio 15 km. Confirmar:
   `SELECT id, name FROM businesses WHERE city_id IS NULL;`

2. Ya arreglados por la tanda anterior (migraciones 95-100), el informe podría listarlos
   igual: centro de El Dorado, ubicación de Paso de los Libres, comercio nuevo naciendo
   con el pin en Oberá.

3. El informe dice "la ciudad #2" como futuro. Ya son tres.

## Los arreglos, en orden

### 1. Falta un `await` — se pierden push (una palabra)

`src/lib/push/server.ts:56` dispara `_sendFcmToUser(userId, payload).catch(...)` sin
await, y la línea 60 retorna de inmediato si el usuario no tiene fila en
`push_subscriptions` — que es exactamente **todo usuario de la app nativa**. El lambda
de Vercel se congela al responder y el envío a FCM queda a mitad de camino.

### 2. Las push de iPhone llegan mudas

El `messaging.send()` de `src/lib/push/fcm.ts` arma bloque `android` con
`sound: "default"` y `channelId: "piki-orders"` (ese canal existe,
`MainActivity.java:29`), y **no hay bloque `apns`**. Sin él iOS entrega en silencio.

```ts
apns: {
  headers: { "apns-priority": "10" },
  payload: { aps: { sound: "default", "thread-id": payload.tag } },
},
```

`requireInteraction` está en el tipo `FcmPayload` y nunca se manda.

Para el comercio conviene además `"interruption-level": "time-sensitive"`, que atraviesa
el modo Concentración — requiere el entitlement
`com.apple.developer.usernotifications.time-sensitive`, que se le pide a Apple.

**No se puede verificar desde ninguna sesión.** La prueba real es mandar una push a un
iPhone con build de TestFlight.

### 3. `ios/App/App/Info.plist` no tiene NINGUNA clave `NS*UsageDescription`

El código pide geolocalización en `checkout-form.tsx:485`, `add-address-form.tsx:106`,
`admin/[slug]/configuracion/settings-form.tsx:~119`, `admin/nuevo/new-business-form.tsx:161`;
y cámara vía file input en `image-uploader.tsx:146` y `menu-scan-modal.tsx:257`.

Faltan `NSLocationWhenInUseUsageDescription` y `NSCameraUsageDescription`.

**Incógnita abierta:** no se pudo determinar si iOS crashea la app al pedir ubicación sin
la clave o si falla en silencio. En el checkout el callback de error es
`() => setLocating(false)`, sin mensaje, y `usingDefaultCoords` bloquea el envío del
pedido — así que no hay riesgo de coordenadas mal guardadas. Pero la diferencia entre
"botón muerto" y "se cierra la app en el checkout" es enorme y hay que probarla en un
iPhone real.

### 4. `check_rate_limit` es decorativa

`GRANT EXECUTE ... TO authenticated, anon` en `28_rate_limits_and_phone_unique.sql`
(~línea 64), la función es SECURITY DEFINER y recibe `p_window_seconds` del llamador. Con
`p_window_seconds := 0` el contador se resetea siempre. El scope que más duele es
`menu-scan` (12/hora), que gasta créditos de Anthropic.

Fix: revocar el grant a `anon` y llamarla con `getAdminClient()` desde
`src/lib/rate-limit.ts`, o hardcodear los límites por prefijo de `p_key` dentro de la
función. **Verificá que no haya más de un bypass** — la auditoría describió uno solo y el
abogado del diablo encontró que había tres.

### 5. Tres índices que faltan en `orders`

```sql
CREATE UNIQUE INDEX CONCURRENTLY ... (mercadopago_payment_id)
  WHERE mercadopago_payment_id IS NOT NULL;
CREATE INDEX CONCURRENTLY ... (business_id, created_at DESC);
CREATE INDEX CONCURRENTLY ... (customer_id, created_at DESC);
```

El de MP es el chequeo de idempotencia del cobro en el webhook — hoy seq scan por cada
pago. El UNIQUE parcial además endurece el doble cobro que ya se arregló antes.

Confirmá primero qué hay:
`SELECT indexname FROM pg_indexes WHERE tablename = 'orders' ORDER BY indexname;`

### 6. Dos `OrdersWatcher` sin filtro

`src/app/rider/page.tsx:101` y `src/app/admin-piki/pedidos/page.tsx:111` escuchan toda la
tabla `orders`. El segundo es el peor: panel de operaciones abierto todo el día.

Además `src/components/realtime/orders-watcher.tsx:70-72` tiene un `setInterval` de 45s
incondicional que dispara `router.refresh()` — un SSR completo con sus dos llamadas de
auth y sus queries. Hacerlo condicional (solo si pasaron >45s sin señal del canal) y
subir el intervalo.

**Ojo:** estos archivos se pisan con los ítems de "avisos que no llegan" del backlog de
la auditoría anterior. Coordinalo.

### 7. Versionar el schema real — subió de prioridad

El repo y la base están desfasados: no hay `CREATE TABLE cities` ni `ADD COLUMN city_id`
en los 102 archivos, hay funciones cuya definición viva no coincide con su `.sql`, y un
overload de `register_as_business` que no está en ningún archivo.

Dejó de ser deuda teórica: **fabricó el hallazgo #1 falso de esta auditoría.** Doce
agentes leyendo `migrations/12` concluyeron que El Dorado no podía vender.
`supabase db diff` contra prod y commitear el resultado.

### 8. Después, en días

Sentry con `instrumentation.ts` + `onRequestError` (hoy hay 100 `console.*` que mueren en
los logs de Vercel y cero alertas), `errorPath: "offline.html"` en `capacitor.config.ts`
(hoy un arranque sin red da WebView en blanco — riesgo de rechazo 2.1 de App Review),
caching del catálogo (43 de 55 rutas dinámicas, cero `revalidate`, el home cuesta 11
queries y dos `auth.getUser()` por navegación), tests de la aritmética de plata, y un
workflow de Android en `codemagic.yaml` (hoy solo existe `ios-release`).

## Cómo priorizarlo junto con el backlog existente

El pendiente de plata —**envío gratis en efectivo**, que quedó a medio arreglar— va
primero. Es lo único que sigue moviendo plata mal todos los días. Después el `await` y el
`apns`, que son los que están costando avisos ahora.

Subí también el ítem de privacidad de teléfonos y domicilios: con 22 repartidores en tres
ciudades ya es presente, no futuro.

## De paso, una consulta que quedó pendiente

Ver los últimos pedidos, para chequear si algún síntoma de la auditoría se está viendo en
producción (comercios tardando en aceptar por las push mudas, pedidos sin rider):

```sql
SELECT o.order_number, o.status, o.total, o.payment_method,
       b.name AS comercio, c.name AS ciudad,
       o.created_at, o.accepted_at, o.delivered_at,
       o.rider_id IS NOT NULL AS tiene_rider
FROM orders o
JOIN businesses b ON b.id = o.business_id
LEFT JOIN cities c ON c.id = b.city_id
ORDER BY o.created_at DESC
LIMIT 5;
```

## Aviso

Trabajá sobre `main` en `4f08b08` o más nuevo. La rama de la auditoría es solo
documentación — no hace falta mergearla, los informes se leen con `git show`.
