import { getAdminClient } from "@/lib/supabase/admin";
import { formatARS, formatDateTimeAR } from "@/lib/utils";
import { EmptyState } from "@/components/empty-state";
import { LifeBuoy } from "@/components/icons";
import { ResolveRefundButton } from "./resolve-refund-button";
import { RetryRefundButton } from "./retry-refund-button";

export default async function RefundFailuresPage() {
  const admin = getAdminClient();
  const { data, error } = await admin
    .from("orders")
    .select(
      `id, order_number, total, mercadopago_payment_id, cancelled_at,
       refund_failed_at, refund_failure_reason,
       business:businesses ( name, slug ),
       customer:profiles!orders_customer_id_fkey ( id, full_name, phone )`,
    )
    .not("refund_failed_at", "is", null)
    .order("refund_failed_at", { ascending: false });

  const rows = data ?? [];

  // Los emails viven en auth.users, no en profiles — se resuelven vía RPC
  // (mismo patrón que el resto del panel de admin-piki).
  const emails = await Promise.all(
    rows.map(async (o) => {
      const customer = Array.isArray(o.customer) ? o.customer[0] : o.customer;
      if (!customer?.id) return null;
      const { data: email } = await admin.rpc("admin_get_user_email", {
        p_user_id: customer.id,
      });
      return (email as string | null) ?? null;
    }),
  );

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-headline-lg font-bold">Reembolsos fallidos</h1>
        <p className="text-body-sm text-on-surface-variant mt-1">
          Pedidos pagados con Mercado Pago cuyo reembolso automático falló al
          cancelarse/rechazarse. Probá primero con “Reintentar reembolso”, que
          vuelve a pedírselo a Mercado Pago. “Marcar resuelto” es solo para
          cuando ya devolviste la plata por afuera: no mueve un peso.
        </p>
      </header>

      {error ? (
        <p className="text-body-md bg-error-container text-on-error-container rounded-2xl p-4">
          {error.message}
        </p>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<LifeBuoy className="size-8" />}
          title="Sin reembolsos pendientes"
          description="Cuando un reembolso automático falle, va a aparecer acá con los datos del cliente para hacer el seguimiento manual."
        />
      ) : (
        <div className="overflow-x-auto bg-surface-container-lowest rounded-2xl shadow-card">
          <table className="w-full text-left">
            <thead className="text-label-md text-on-surface-variant">
              <tr className="border-b border-outline-variant/40">
                <Th>#</Th>
                <Th>Comercio</Th>
                <Th>Cliente</Th>
                <Th className="text-right">Monto</Th>
                <Th>Pago MP</Th>
                <Th>Motivo</Th>
                <Th>Falló</Th>
                <Th></Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o, idx) => {
                const business = Array.isArray(o.business) ? o.business[0] : o.business;
                const customer = Array.isArray(o.customer) ? o.customer[0] : o.customer;
                const email = emails[idx];
                return (
                  <tr
                    key={o.id}
                    className="border-b border-outline-variant/20 last:border-0 align-top"
                  >
                    <Td>
                      <span className="font-semibold">#{o.order_number}</span>
                    </Td>
                    <Td>{business?.name ?? "—"}</Td>
                    <Td>
                      <p className="font-semibold">{customer?.full_name ?? "—"}</p>
                      {email ? (
                        <p className="text-label-md text-on-surface-variant">{email}</p>
                      ) : null}
                      {customer?.phone ? (
                        <p className="text-label-md text-on-surface-variant">
                          {customer.phone}
                        </p>
                      ) : null}
                    </Td>
                    <Td className="text-right font-semibold">
                      {formatARS(Number(o.total))}
                    </Td>
                    <Td>
                      <span className="text-label-md text-on-surface-variant break-all">
                        {o.mercadopago_payment_id ?? "—"}
                      </span>
                    </Td>
                    <Td>
                      <span className="text-label-md text-on-surface-variant">
                        {o.refund_failure_reason ?? "—"}
                      </span>
                    </Td>
                    <Td>
                      <span className="text-label-md text-on-surface-variant">
                        {o.refund_failed_at
                          ? formatDateTimeAR(o.refund_failed_at, {
                              dateStyle: "short",
                              timeStyle: "short",
                            })
                          : "—"}
                      </span>
                    </Td>
                    <Td>
                      <div className="flex flex-col items-start gap-2">
                        <RetryRefundButton orderId={o.id} />
                        <ResolveRefundButton orderId={o.id} />
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return (
    <th className={`px-4 py-3 font-semibold whitespace-nowrap ${className ?? ""}`}>
      {children}
    </th>
  );
}

function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 text-body-sm ${className ?? ""}`}>{children}</td>;
}
