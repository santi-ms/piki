// Minimal HTML templates for transactional emails. No CSS framework — just
// inline styles because email clients mangle anything fancier. Keep them
// short, friendly, with one clear CTA.

import { optionsLabel } from "@/lib/order-options";

const APP_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";
const BRAND = "#E85D2D";

function shell(title: string, body: string, ctaText?: string, ctaHref?: string) {
  const cta =
    ctaText && ctaHref
      ? `<a href="${ctaHref}" style="display:inline-block;background:${BRAND};color:#fff;padding:14px 24px;border-radius:9999px;text-decoration:none;font-weight:700;margin-top:16px">${ctaText}</a>`
      : "";
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><title>${title}</title></head>
<body style="margin:0;background:#FFF6F0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1C1B1F;">
  <div style="max-width:560px;margin:0 auto;padding:32px 16px">
    <div style="background:#fff;border-radius:24px;padding:32px;box-shadow:0 1px 4px rgba(0,0,0,0.04)">
      <p style="color:${BRAND};font-size:28px;font-weight:900;margin:0 0 16px;letter-spacing:-0.02em">Piki</p>
      ${body}
      ${cta}
    </div>
    <p style="text-align:center;font-size:12px;color:#666;margin-top:16px">
      © Piki · <a href="${APP_URL}" style="color:#666">${APP_URL.replace(/^https?:\/\//, "")}</a>
    </p>
  </div>
</body></html>`;
}

export function businessSubmittedEmail(name: string, businessName: string) {
  return {
    subject: "Recibimos tu solicitud — Piki",
    html: shell(
      "Solicitud recibida",
      `<h1 style="font-size:24px;margin:0 0 8px">¡Gracias, ${escapeHtml(name)}!</h1>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0 0 12px">
         Recibimos la solicitud de <strong>${escapeHtml(businessName)}</strong>.
         Vamos a revisar los datos en las próximas <strong>24-48 horas hábiles</strong>
         y te avisamos por este mismo email apenas esté activo.
       </p>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0 0 12px">
         <strong>Mientras tanto:</strong> podés entrar al panel y dejar listo el menú,
         las fotos y los horarios para empezar a recibir pedidos el día 1.
       </p>
       <p style="font-size:15px;line-height:1.5;color:#666;margin:0 0 4px">
         <strong>Comisión:</strong> 10% bonificada los primeros 3 meses desde la
         activación.
       </p>
       <p style="font-size:15px;line-height:1.5;color:#666;margin:0">
         <strong>Cobros:</strong> el rider te paga en efectivo al pasar a buscar
         el pedido, ya con la comisión descontada. Sin transferencias, sin esperas.
       </p>`,
      "Ir al panel",
      `${APP_URL}/admin`,
    ),
  };
}

export function businessApprovedEmail(name: string, businessName: string, slug: string) {
  return {
    subject: "Tu comercio ya está activo en Piki 🎉",
    html: shell(
      "Comercio aprobado",
      `<h1 style="font-size:24px;margin:0 0 8px">¡Hola ${escapeHtml(name)}!</h1>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0 0 8px">
         Aprobamos <strong>${escapeHtml(businessName)}</strong> y ya está visible para los clientes.
       </p>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0">
         Entrá al panel para cargar tu menú, ajustar horarios y empezar a recibir pedidos.
       </p>`,
      "Ir al panel",
      `${APP_URL}/admin/${slug}`,
    ),
  };
}

export function businessRejectedEmail(name: string, businessName: string) {
  return {
    subject: "Sobre tu solicitud de comercio en Piki",
    html: shell(
      "Comercio no aprobado",
      `<h1 style="font-size:24px;margin:0 0 8px">Hola ${escapeHtml(name)},</h1>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0 0 8px">
         Por ahora no pudimos aprobar <strong>${escapeHtml(businessName)}</strong>.
         Si pensás que es un error o querés que revisemos otra vez, respondé este email.
       </p>`,
    ),
  };
}

export function riderSubmittedEmail(name: string) {
  return {
    subject: "Recibimos tu solicitud de rider — Piki",
    html: shell(
      "Solicitud recibida",
      `<h1 style="font-size:24px;margin:0 0 8px">¡Gracias, ${escapeHtml(name)}!</h1>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0 0 12px">
         Recibimos tu solicitud para repartir con Piki. Vamos a revisar la
         documentación en las próximas <strong>24-48 horas hábiles</strong>
         y te avisamos por este mismo email apenas estés habilitado.
       </p>
       <p style="font-size:15px;line-height:1.5;color:#666;margin:0 0 4px">
         <strong>Cómo se cobra:</strong> el costo de envío de cada entrega es
         tuyo completo. Si el pedido es en efectivo te lo quedás en el acto;
         si el cliente pagó online, Piki te lo transfiere dentro de las
         24-48hs de la entrega.
       </p>
       <p style="font-size:15px;line-height:1.5;color:#666;margin:0 0 4px">
         <strong>Horario:</strong> vos elegís cuándo estar online. No hay
         turnos mínimos ni cupos.
       </p>
       <p style="font-size:15px;line-height:1.5;color:#666;margin:0">
         <strong>Relación:</strong> trabajás como repartidor independiente,
         sin relación de dependencia. Sos tu propio jefe.
       </p>`,
    ),
  };
}

export function riderApprovedEmail(name: string) {
  return {
    subject: "¡Ya podés repartir con Piki!",
    html: shell(
      "Rider aprobado",
      `<h1 style="font-size:24px;margin:0 0 8px">¡Buenas, ${escapeHtml(name)}!</h1>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0 0 8px">
         Tu cuenta de rider está activa. Cuando estés listo, entrá a la app, ponete
         <strong>online</strong> y te empezamos a notificar pedidos cercanos.
       </p>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0">
         Cobrás por viaje y la plata sale apenas marcás el pedido como entregado.
       </p>`,
      "Empezar a repartir",
      `${APP_URL}/rider`,
    ),
  };
}

export function riderRejectedEmail(name: string) {
  return {
    subject: "Sobre tu solicitud como rider en Piki",
    html: shell(
      "Rider no aprobado",
      `<h1 style="font-size:24px;margin:0 0 8px">Hola ${escapeHtml(name)},</h1>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0">
         Por ahora no pudimos habilitarte como rider. Si pensás que es un error o
         querés que revisemos otra vez (con docs nuevas si hace falta), respondé
         este email.
       </p>`,
    ),
  };
}

// ─── Customer order lifecycle ─────────────────────────────────────────────

type OrderItem = {
  quantity: number;
  product_name: string;
  selected_options?: unknown;
};

export function orderConfirmedEmail(
  customerName: string,
  orderNumber: string,
  orderId: string,
  businessName: string,
  total: number,
  items: OrderItem[],
) {
  const itemsHtml = items
    .map((i) => {
      const opts = optionsLabel(i.selected_options);
      const optsHtml = opts
        ? `<span style="color:#777;font-size:13px"> — ${escapeHtml(opts)}</span>`
        : "";
      return `<li style="margin:4px 0">${i.quantity}× ${escapeHtml(i.product_name)}${optsHtml}</li>`;
    })
    .join("");
  return {
    subject: `Tu pedido #${orderNumber} en Piki`,
    html: shell(
      `Pedido #${orderNumber} confirmado`,
      `<h1 style="font-size:24px;margin:0 0 8px">¡Gracias, ${escapeHtml(customerName)}!</h1>
       <p style="font-size:16px;line-height:1.5;color:#444;margin:0 0 12px">
         Recibimos tu pedido <strong>#${orderNumber}</strong> en
         <strong>${escapeHtml(businessName)}</strong>. Te avisamos por mail
         cuando esté en camino.
       </p>
       <ul style="margin:0 0 12px;padding-left:20px;color:#444;font-size:15px">${itemsHtml}</ul>
       <p style="font-size:18px;font-weight:700;color:#1C1B1F;margin:0">
         Total: ${formatARS(total)}
       </p>`,
      "Ver mi pedido",
      `${APP_URL}/pedidos/${orderId}`,
    ),
  };
}

function formatARS(n: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(n);
}

function escapeHtml(s: string) {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
