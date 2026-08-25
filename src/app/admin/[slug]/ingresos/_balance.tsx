import { AlertCircle, Ban, CheckCircle2, Wallet } from "@/components/icons";
import { orderCode } from "@/lib/order-code";
import { formatARS, formatDateTimeAR } from "@/lib/utils";
import type { BusinessBalance } from "@/lib/owner-queries";

/**
 * Saldo del comercio con Piki.
 *
 * En efectivo el comercio cobra el pedido entero en la puerta —incluidos la
 * comisión y el cargo de servicio, que son de Piki— así que queda debiéndolos.
 * No hay que ir a pagarlos: se descuentan solos del próximo pedido con Mercado
 * Pago, donde el split ya deja todo liquidado. Esta tarjeta existe para que el
 * comercio entienda de dónde sale ese descuento antes de verlo en su cuenta de
 * MP, no después.
 */
export function BusinessBalanceCard({ balance }: { balance: BusinessBalance }) {
  const owing = balance.balance > 0;
  // Saldo negativo = Piki le debe al comercio. Pasa al entregar con su propio
  // repartidor: adelantó ese pago de su bolsillo. También cuando un cupón
  // supera lo que Piki cobraba en ese pedido. El crédito se consume solo
  // contra lo que deba en los próximos pedidos en efectivo.
  const credit = balance.balance < 0;

  return (
    <section className="mb-6 flex flex-col gap-3">
      <div
        className={`rounded-2xl p-5 shadow-card ${
          balance.isBlocked
            ? "bg-error text-on-error"
            : owing
              ? "bg-tertiary-container/40 text-on-tertiary-container"
              : "bg-success-container text-on-success-container"
        }`}
      >
        <p className="text-label-md font-semibold uppercase tracking-wide opacity-90 mb-1 flex items-center gap-2">
          <Wallet className="size-4" />
          {owing
            ? "Pendiente de descontar"
            : credit
              ? "Piki te debe"
              : "Estás al día con Piki"}
        </p>
        <p className="text-headline-lg font-bold">
          {formatARS(Math.abs(balance.balance))}
        </p>

        {credit && (
          <p className="text-body-sm opacity-90 mt-2">
            Es lo que adelantaste de tu bolsillo: el pago a tu repartidor, o un
            cupón que superó lo que nos correspondía. Este crédito se descuenta
            solo de lo que debas en tus próximos pedidos en efectivo.
          </p>
        )}

        <p className="text-body-sm opacity-90 mt-2">
          {credit ? null : owing ? (
            balance.settlesViaPlatform ? (
              <>
                Es lo que le corresponde a Piki de tus pedidos en efectivo,
                que cobraste enteros en la puerta. Los descontamos de
                tu próxima liquidación.
              </>
            ) : balance.canCollectMp ? (
              <>
                Es lo que le corresponde a Piki de tus pedidos en efectivo,
                que cobraste enteros en la puerta. No tenés que
                transferir nada:{" "}
                <span className="font-semibold">
                  se descuenta sola de tu próximo pedido con Mercado Pago
                </span>
                .
              </>
            ) : (
              /* Sin Mercado Pago conectado, la deuda NO tiene salida: se salda
                 descontándola de un pedido con MP que este comercio nunca va a
                 tener. Antes se le decía igual que "se descuenta sola", así que
                 esperaba algo que no podía pasar mientras el saldo lo acercaba
                 al bloqueo. */
              <>
                Es lo que le corresponde a Piki de tus pedidos en efectivo, que
                cobraste enteros en la puerta.{" "}
                <span className="font-semibold">
                  Como todavía no tenés Mercado Pago conectado, esta deuda no se
                  descuenta sola
                </span>
                : se salda conectando tu cuenta —y ahí sale del primer pedido
                que cobres— o depositando. Escribinos y lo vemos.
              </>
            )
          ) : (
            <>
              En los pedidos con Mercado Pago no queda nada pendiente: el
              descuento ya viene hecho. En los de efectivo cobrás todo en la
              puerta y acá vas a ver lo que queda para Piki, que se descuenta
              solo del siguiente pedido con MP.
            </>
          )}
        </p>

        {owing && (
          <dl className="mt-4 pt-3 border-t border-current/20 grid grid-cols-3 gap-3 text-center">
            <Cell label="Acumulado" value={formatARS(balance.commissionOwed)} />
            <Cell label="Ya descontado" value={formatARS(balance.recoveredViaMp)} />
            <Cell label="Depositado" value={formatARS(balance.deposited)} />
          </dl>
        )}

        {balance.isBlocked && (
          <p className="text-body-sm font-bold mt-4 flex items-start gap-2">
            <Ban className="size-5 shrink-0" />
            <span>
              Superaste el límite de {formatARS(balance.threshold)}, así que por
              ahora no vas a recibir pedidos en efectivo. Seguís vendiendo
              normal por Mercado Pago, y con cada uno el saldo baja hasta
              destrabarse solo.
            </span>
          </p>
        )}
      </div>

      {!balance.isBlocked && owing && !balance.settlesViaPlatform && (
        <p className="text-label-md text-on-surface-variant flex items-start gap-2 px-1">
          <AlertCircle className="size-4 shrink-0 mt-0.5" />
          Si el saldo pasa de {formatARS(balance.threshold)} dejás de recibir
          pedidos en efectivo hasta que baje. Los de Mercado Pago siguen
          normal.
        </p>
      )}

      {balance.recoveries.length > 0 && (
        <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <h2 className="text-body-md font-bold mb-1">
            Dónde se descontó
          </h2>
          <p className="text-body-sm text-on-surface-variant mb-3">
            Pedidos de Mercado Pago donde ya te descontamos comisión pendiente.
          </p>
          <ul className="divide-y divide-outline-variant/40">
            {balance.recoveries.map((r) => (
              <li key={r.id} className="py-2 flex items-center gap-3">
                <CheckCircle2 className="size-4 text-success shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-semibold">
                    Pedido #{orderCode(r.id)}
                  </p>
                  {r.paid_at && (
                    <p className="text-label-md text-on-surface-variant">
                      {formatDateTimeAR(r.paid_at, {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </p>
                  )}
                </div>
                <p className="text-body-sm font-bold tabular-nums shrink-0">
                  −{formatARS(r.amount)}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {balance.deposits.length > 0 && (
        <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
          <h2 className="text-body-md font-bold mb-3">Tus depósitos</h2>
          <ul className="divide-y divide-outline-variant/40">
            {balance.deposits.map((d) => (
              <li key={d.id} className="py-2 flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-body-sm font-semibold">
                    {formatARS(d.amount)}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {formatDateTimeAR(d.paid_at, {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                    {d.reference ? ` · ${d.reference}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-label-md opacity-80">{label}</dt>
      <dd className="text-body-md font-bold tabular-nums">{value}</dd>
    </div>
  );
}
