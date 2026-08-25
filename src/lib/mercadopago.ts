import "server-only";
import { MercadoPagoConfig, Preference, Payment, PaymentRefund } from "mercadopago";

const APP_ID = process.env.MP_APP_ID!;
const ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN!;
const CLIENT_SECRET = process.env.MP_CLIENT_SECRET!;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL!;

// URL a la que MP redirige al comercio después del OAuth
export const MP_OAUTH_REDIRECT_URI = `${SITE_URL}/api/mp/oauth/callback`;

// Cliente de la plataforma (cuenta de Piki)
export function getPlatformClient() {
  return new MercadoPagoConfig({ accessToken: ACCESS_TOKEN });
}

// Access token de la cuenta de Piki. Se usa como collector para comercios
// marcados `settles_via_platform` (excepción puntual: comercios sin cuenta
// MP propia a los que Piki les cobra y liquida por afuera del sistema).
export function getPlatformAccessToken(): string {
  return ACCESS_TOKEN;
}

// Cliente de un comercio específico (para Marketplace)
export function getBusinessMPClient(accessToken: string) {
  return new MercadoPagoConfig({ accessToken });
}

// URL de autorización OAuth que el comercio debe visitar. `state` viaja
// ida y vuelta a través de MP sin modificar — le metemos un nonce además
// del businessId para que el callback pueda confirmar que la respuesta
// corresponde al flujo que este mismo navegador inició (ver oauth/url y
// oauth/callback: el nonce también se guarda en una cookie httpOnly y se
// compara ahí, cerrando un login-CSRF de OAuth).
export function getOAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: APP_ID,
    response_type: "code",
    platform_id: "mp",
    redirect_uri: MP_OAUTH_REDIRECT_URI,
    state,
  });
  return `https://auth.mercadopago.com.ar/authorization?${params}`;
}

// Intercambia el código OAuth por el access_token del comercio
export async function exchangeOAuthCode(code: string): Promise<{
  access_token: string;
  refresh_token: string;
  user_id: number;
  expires_in: number;
}> {
  const body = {
    client_id: APP_ID,
    client_secret: CLIENT_SECRET,
    code,
    redirect_uri: MP_OAUTH_REDIRECT_URI,
    grant_type: "authorization_code",
  };

  const res = await fetch("https://api.mercadopago.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const responseText = await res.text();
  if (!res.ok) {
    throw new Error(`MP OAuth error ${res.status}: ${responseText}`);
  }
  return JSON.parse(responseText);
}

export type PreferenceInput = {
  orderId: string;
  items: Array<{ name: string; quantity: number; unit_price: number }>;
  marketplaceFee: number; // comisión de Piki en ARS
  businessAccessToken: string;
  // true para comercios `settles_via_platform`: el collector es la propia
  // cuenta de Piki, no hay split — Piki cobra el 100% y liquida el resto
  // al comercio por afuera de MP. `marketplace_fee` no aplica en ese caso
  // (el collector y el marketplace app son la misma cuenta).
  isPlatformCollector?: boolean;
  /**
   * Token de seguimiento, sólo para pedidos de invitado.
   *
   * De MP se vuelve muy seguido en el navegador del sistema y no adentro de la
   * app, así que la cookie de sesión no viaja. Un registrado inicia sesión y
   * listo; un invitado no tiene con qué, y se quedaría sin poder ver un pedido
   * que ya pagó. Con esto vuelve a /seguimiento, que no necesita sesión.
   *
   * Para un registrado va sin definir y las back_urls quedan exactamente como
   * estaban: no tiene sentido pasear un token que no hace falta.
   */
  guestToken?: string | null;
};

// Crea una preferencia de pago MP usando el token del comercio (o el de la
// plataforma para comercios `settles_via_platform`).
// marketplace_fee = comisión de Piki → va automáticamente a la cuenta de Piki
export async function createMPPreference(input: PreferenceInput): Promise<{
  id: string;
  init_point: string;     // link de producción
  sandbox_init_point: string; // link de prueba
}> {
  const client = getBusinessMPClient(input.businessAccessToken);
  const preferenceApi = new Preference(client);

  const result = await preferenceApi.create({
    body: {
      external_reference: input.orderId,
      ...(input.isPlatformCollector
        ? {}
        : {
            marketplace: APP_ID,
            marketplace_fee: Math.round(input.marketplaceFee), // en ARS, entero
          }),
      items: input.items.map((i, idx) => ({
        id: String(idx + 1),
        title: i.name,
        quantity: i.quantity,
        unit_price: Number(i.unit_price),
        currency_id: "ARS",
      })),
      back_urls: (() => {
        const base = input.guestToken
          ? `${SITE_URL}/seguimiento/${input.orderId}?t=${input.guestToken}&pago=`
          : `${SITE_URL}/pedidos/${input.orderId}?pago=`;
        return {
          success: `${base}ok`,
          failure: `${base}error`,
          pending: `${base}pendiente`,
        };
      })(),
      auto_return: "approved",
      notification_url: `${SITE_URL}/api/mp/webhook`,
      statement_descriptor: "PIKI",
    },
  });

  return {
    id: result.id!,
    init_point: result.init_point!,
    sandbox_init_point: result.sandbox_init_point!,
  };
}

// Obtiene los detalles de un pago MP (para el webhook)
export async function getMPPayment(paymentId: string) {
  const client = getPlatformClient();
  const paymentApi = new Payment(client);
  return paymentApi.get({ id: paymentId });
}

// Reembolsa el pago completo. El pago pertenece a la cuenta MP del comercio
// (marketplace: el token del comercio fue el collector), así que el
// reembolso también se emite con ese token, no con el de la plataforma.
export async function refundMPPayment(paymentId: string, businessAccessToken: string) {
  const client = getBusinessMPClient(businessAccessToken);
  const refundApi = new PaymentRefund(client);
  return refundApi.total({ payment_id: paymentId });
}
