<p align="center">
  <img src="public/piki-logo.png" alt="Piki" width="160" />
</p>

<h1 align="center">Piki</h1>

<p align="center">
  Marketplace de delivery local para Oberá, Misiones (Argentina).<br />
  Web, PWA y apps nativas para Android e iOS, en producción en <a href="https://www.piki.ar">piki.ar</a>.
</p>

---

## Qué es

Piki conecta a los vecinos de Oberá con los comercios de su ciudad. La idea nació de un problema concreto: las grandes apps de delivery no operan en la ciudad, y los pedidos se coordinaban a mano por WhatsApp. Piki ofrece catálogo, carrito, pago online y seguimiento del pedido, con una comisión mucho más baja que la de las plataformas grandes.

Tiene cuatro tipos de usuario, cada uno con su propio panel:

- **Clientes:** exploran comercios, arman el carrito, pagan con Mercado Pago o en efectivo y siguen el pedido en vivo en un mapa. Suman puntos con cada compra y los cambian por premios.
- **Comercios** (`/admin`): gestionan menú, pedidos, promociones, equipo e ingresos. Pueden cargar el menú sacándole fotos a la carta: una IA la lee y el comercio revisa antes de importar.
- **Riders** (`/rider`): toman pedidos disponibles, comparten su ubicación durante la entrega y ven sus ganancias.
- **Administración de Piki** (`/admin-piki`): aprobación de comercios y riders, ciudades, cupones, métricas, reembolsos, liquidaciones y soporte. Las empresas de mandados asociadas tienen su panel en `/flota`.

## Stack

| Capa | Tecnologías |
| --- | --- |
| Frontend | Next.js 16 (App Router, Server Components y Server Actions), React 19, TypeScript, Tailwind CSS 4 |
| Estado y formularios | Zustand, React Hook Form, Zod |
| Backend y datos | Supabase: PostgreSQL con Row Level Security, funciones RPC, Auth, Storage y Realtime |
| Pagos | Mercado Pago (Checkout Pro, webhooks firmados y OAuth para cobrar a nombre de cada comercio) |
| Mapas | Leaflet + OpenStreetMap, Nominatim para geocodificar direcciones |
| Notificaciones | Web Push (VAPID), Firebase Cloud Messaging en las apps nativas, mails con Resend y avisos internos por Telegram |
| IA | Claude (Anthropic SDK) para leer fotos de cartas y armar el menú |
| Apps móviles | Capacitor 8 (Android e iOS), login nativo con Google y Apple, builds en Codemagic |
| Infraestructura | Vercel (región São Paulo), Vercel Analytics y Speed Insights |
| Tests | Playwright (E2E) y `node:test` |

## Estructura

```
src/
  app/
    (app)/          # experiencia del cliente: inicio, comercio, carrito, checkout, pedidos, puntos
    (auth)/         # registro e inicio de sesión
    (marketing)/    # páginas institucionales y legales
    (noche)/        # landing y páginas para sumar comercios y riders
    admin/          # panel del comercio
    rider/          # panel del rider
    admin-piki/     # panel de administración de la plataforma
    flota/          # panel de empresas de mandados
    seguimiento/    # seguimiento público de un pedido
    api/            # webhooks de Mercado Pago, OAuth y tareas programadas
  components/       # componentes compartidos de UI
  lib/              # lógica de dominio: pedidos, cupones, comisiones, push, pagos, Supabase
supabase-export/
  migrations/       # esquema, políticas RLS y funciones de la base, en orden
android/, ios/      # proyectos nativos de Capacitor
tests/              # tests E2E con Playwright y tests de regresión
scripts/            # scripts de apoyo (procesamiento de imágenes y listas de comercios)
```

## Cómo correrlo

Requisitos: Node.js 20 o superior y un proyecto de Supabase.

```bash
git clone https://github.com/santi-ms/piki.git
cd piki
npm install
cp .env.example .env.local   # completá las variables
npm run dev
```

La app queda en [http://localhost:3000](http://localhost:3000).

Para preparar la base, aplicá en orden los archivos de `supabase-export/migrations/` en tu proyecto de Supabase, desde el editor SQL o con la CLI de Supabase.

### Variables de entorno

Todas están listadas y comentadas en [`.env.example`](.env.example). Para levantar el sitio alcanza con las de Supabase y `NEXT_PUBLIC_SITE_URL`; el resto habilita pagos, notificaciones, login con Google, IA y tareas programadas.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run start` | Sirve el build de producción |
| `npm run lint` | ESLint con la configuración de Next.js |
| `npm run typecheck` | Chequeo de tipos de TypeScript |
| `npm test` | Tests de regresión con `node:test` |
| `npm run test:e2e` | Tests E2E con Playwright (ver [`tests/README.md`](tests/README.md)) |
| `npm run test:admin` | Solo los tests de rendimiento del panel de administración |

Cada push a `main` y cada pull request corren lint, tipos y tests en GitHub Actions (`.github/workflows/ci.yml`).

## Apps móviles

Las apps de Android e iOS usan Capacitor y cargan el sitio desplegado, así que comparten el código y las Server Actions de la web. Suman push nativo, login con Google y Apple, y ubicación del rider.

```bash
npx cap sync
npx cap open android   # o ios
```

Para firmar el build de Android, copiá `android/keystore.properties.example` a `android/keystore.properties` con los datos de tu keystore. Ese archivo y los keystores están en `.gitignore`. Los builds de iOS se generan en Codemagic (`codemagic.yaml`), con las credenciales cargadas como variables de entorno del servicio.

## Seguridad

- Los permisos sobre los datos se resuelven en la base con Row Level Security; la clave de servicio de Supabase solo se usa del lado del servidor.
- El webhook de Mercado Pago verifica la firma HMAC de cada notificación, y las tareas programadas validan un secreto antes de correr.
- Las acciones sensibles tienen límites de uso del lado del servidor.
- Ningún secreto vive en el repo: todo se configura por variables de entorno.

## Autor

Hecho por [Santino Martins](https://github.com/santi-ms).
