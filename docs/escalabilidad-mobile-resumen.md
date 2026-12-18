# ¿Conviene reescribir las apps de Piki en nativo?

**No.** Seguir con Capacitor, y gastar esas semanas en el backend.

Resumen ejecutivo de la auditoría. El detalle completo, con los 75 hallazgos y su
evidencia, está en [`auditoria-escalabilidad-mobile.md`](./auditoria-escalabilidad-mobile.md).

---

## Los tres números

| | |
|---|---|
| Hallazgos confirmados | **75** (2 refutados por los verificadores) |
| Que exigen abandonar Capacitor | **0** |
| Que quedaron en severidad crítica | **0** |

Ninguno de los 75 se arregla reescribiendo en Swift o Kotlin. El único que necesita
capacidad nativa real — ubicación en segundo plano con la pantalla apagada — se
resuelve con un plugin dentro del proyecto Capacitor actual.

## Por qué

**La app no es una app.** Es piki.ar dentro de un WebView apuntado a producción
(`capacitor.config.ts:17`). No hay bundle local: el `.ipa` y el `.apk` cargan el sitio
en vivo en cada arranque.

Eso tiene una consecuencia que decide toda la discusión: la escalabilidad del backend y
la performance del shell **son el mismo problema que tiene la web**. Los índices que
faltan en `orders`, el `validate_delivery_distance` mono-ciudad, el rate limit abierto a
`anon`, la ausencia total de error tracking — todo eso sigue idéntico el día después de
tener dos codebases nativos. Una reescritura no toca ninguno.

**Y el caso que justificaría ir a nativo todavía no se intentó.** `riders.current_location`
está declarada desde la primera migración, con índice GIST, y nadie la escribe nunca. No
hay tracking de rider ni siquiera en foreground. Eso además deja como código muerto el
geofence antifraude de `rider_mark_delivered`. Migrar a nativo para conseguir background
location cuando no escribiste el foreground es comprar un tractor sin haber probado la pala.

**La opción intermedia también se descartó, con la doc en la mano.** "Capacitor pero con
bundle local" suena sensato y en este repo es peor que la reescritura: el export estático
de tu versión de Next no soporta Cookies, Proxy, Server Actions ni rutas dinámicas sin
`generateStaticParams` — y tenés 15 páginas con segmento dinámico y cero `generateStaticParams`.
Sobrevivirían solo las ~9 de marketing, que son exactamente las que la app se saltea.

## Qué te limita de verdad

No es el WebView. En orden de cuándo te pega:

1. **El desfasaje entre las migraciones y la base.** Hay funciones cuya definición viva no
   coincide con el `.sql` del repo, y objetos que existen en la base y en ningún archivo
   (`cities`, las columnas `city_id`, un overload de `register_as_business`). No es una
   deuda cosmética: **esta auditoría produjo un bloqueante #1 falso por esa causa** — leyó
   `migrations/12` y concluyó que la cobertura se medía contra un punto global de Oberá,
   cuando la versión viva resuelve el centro desde `cities` vía `businesses.city_id`
   (verificado contra producción, ver *Correcciones*). Cualquiera que audite, debuguee o
   incorpore gente al proyecto va a tropezar con lo mismo.
2. **El despacho manual.** El rider con el celular en el bolsillo queda marcado offline por
   un `setInterval` que se congela, y el push de pedido nuevo filtra justamente por
   `availability='online'` — o sea que lo excluye del aviso que lo despertaría. La escalada
   termina en un humano por Telegram. Ese humano es el techo. *(El umbral de 300-500
   pedidos/día es estimación, no medición; el mecanismo sí está verificado.)*
3. **iOS degradado hoy, no al escalar.** Las push llegan mudas y faltan las claves de
   permisos en el `Info.plist`.
4. **Postgres,** al orden de 1-3M de filas en `orders`.

## Qué hacer ya

Los seis primeros son de horas y atacan lo que te está costando pedidos ahora.

| # | Qué | Dónde |
|---|---|---|
| 1 | Agregar el `await` que falta — el envío por FCM se pierde justo para los usuarios de la app nativa | `src/lib/push/server.ts:56` |
| 2 | Bloque `apns` (sonido) + las dos claves `NSUsageDescription` | `src/lib/push/fcm.ts`, `ios/App/App/Info.plist` |
| 3 | Tres índices en `orders`: `mercadopago_payment_id` (UNIQUE parcial), `(business_id, created_at DESC)`, `(customer_id, created_at DESC)` | migración nueva |
| 4 | Desacoplar el push de pickup de la presencia — **separando el conteo del envío**, o se rompe `notifyAdminNoRider` | `src/lib/push/notifications.ts:489` |
| 5 | Cerrar `check_rate_limit`: hoy con `p_window_seconds := 0` el limitador es decorativo | migración + `src/lib/rate-limit.ts` |
| 6 | `filter` en los **dos** `OrdersWatcher` sin filtrar | `rider/page.tsx:101`, `admin-piki/pedidos/page.tsx:111` |

Después, en días: **versionar el schema real** (`supabase db diff` contra prod, y commitear
`cities`, las columnas `city_id` y las definiciones vivas que divergen del repo — es lo que
produjo el falso positivo de esta auditoría), `errorPath` + `offline.html`, Sentry, cachear
el catálogo, tests de la aritmética de plata, y recién entonces tracking de rider en
foreground para medir antes de decidir sobre background.

Los 12 ítems suman del orden de 3-6 semanas de una persona. La reescritura nativa cuesta
20-50 veces más y ataca el 2%.

## Costo de ir a nativo, si igual se quisiera

Primero habría que construir **una API que hoy no existe**: la lógica vive co-locada en
Server Components y Server Actions (23 archivos `"use server"`, 76 call-sites de
service-role que bypassean RLS, auth por cookie + SSR). Endurecer las ~83 policies para
que aguanten un cliente no confiable es un proyecto de seguridad en sí mismo, sobre un
sistema que mueve pagos y liquidaciones.

Después, dos clientes nativos para ~29 pantallas reales. Estimado: **6-12 meses de 2-3
desarrolladores** hasta paridad. Para el equipo actual eso no es "meses sin construir
producto": es parar. Y se pierde el rollback instantáneo — hoy un deploy malo se revierte
en Vercel en un click; con app nativa se revierte pasando por App Review.

## Cuándo reconsiderar

Ninguno de estos disparadores está activo hoy:

- Que el plugin de background geolocation resulte insuficiente **en la práctica**, después
  de haber medido el foreground.
- Que Apple deniegue el entitlement de *critical alerts* **y** se compruebe que el negocio
  depende de eso. Antes hay que agotar lo barato, que ni se intentó: hoy no existe una sola
  línea de audio en los 234 archivos del proyecto.
- Que el equipo pase de ~5 ingenieros de producto.
- Que se mida el cold start real en 4G de Misiones y siga costando conversión. Hoy no hay
  instrumentación, así que cualquier afirmación sobre "la app es lenta" es anecdótica.

## Correcciones posteriores a la auditoría

**El bloqueante #1 era un falso positivo.** La auditoría lo dio como el techo principal:
que `validate_delivery_distance` medía la cobertura contra un punto único global de Oberá
y que por eso una ciudad nueva no podría vender. Se verificó contra producción y es falso.
La definición viva resuelve el centro y el radio desde `cities`, uniendo por
`businesses.city_id`, y solo cae al `platform_settings` global cuando el comercio no tiene
ciudad asignada. El archivo `migrations/12` quedó obsoleto y nunca se actualizó.

Lo que sí sobrevive de ese hallazgo, en versión angosta y correcta: **un comercio con
`city_id IS NULL` cae al fallback y se mide contra Oberá con radio 15 km.** Vale confirmar
que no haya ninguno:

```sql
SELECT id, name FROM businesses WHERE city_id IS NULL;
```

**El encuadre multi-ciudad estaba mal.** El informe habla de "el día 1 de la ciudad #2"
como algo futuro. Piki ya opera en tres: Oberá, El Dorado y Paso de los Libres.

**Varios hallazgos ya estaban arreglados** por una auditoría anterior (migraciones 95-100):
el centro de El Dorado que estaba 52 km al este, la imposibilidad de Paso de los Libres de
guardar su ubicación, y el comercio nuevo que nacía con el pin en el centro de Oberá sin
importar su ciudad.

---

*Auditoría de 12 agentes sobre el commit `4f08b08`: 5 auditores por dimensión, 5
verificadores adversariales cuyo trabajo era refutar cada hallazgo, síntesis y una pasada
final de abogado del diablo que corrigió 9 puntos de la propia síntesis. Las cifras de este
resumen son las corregidas por esa última pasada.*
