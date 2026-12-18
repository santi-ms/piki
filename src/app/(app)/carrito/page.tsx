"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import {
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Bike,
  Clock,
  ChevronRight,
} from "@/components/icons";
import { ProductImagePlaceholder } from "@/components/product-image-placeholder";
import { EmptyHero } from "@/components/empty-state";
import { Button, buttonClasses } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Modal } from "@/components/ui/modal";
import { useCart } from "@/lib/cart-store";
import { formatARS, mpServiceFee } from "@/lib/utils";

// El carrito vive en localStorage: hasta hidratar se muestra el estado del
// servidor (vacío) para no generar un mismatch.
const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

export default function CartPage() {
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
  const [confirmClear, setConfirmClear] = useState(false);

  const items = useCart((s) => s.items);
  const businessName = useCart((s) => s.businessName);
  const businessSlug = useCart((s) => s.businessSlug);
  const inc = useCart((s) => s.inc);
  const dec = useCart((s) => s.dec);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);
  const minOrder = useCart((s) => s.businessMinOrder);

  const subtotal = items.reduce((acc, i) => acc + i.quantity * i.price, 0);
  // El mínimo se compara contra el subtotal de productos, igual que lo hace
  // create_order en la base — no contra el total con envío.
  const falta = minOrder && minOrder > subtotal ? minOrder - subtotal : 0;

  // El cargo de servicio se cobra siempre, con los dos métodos de pago, y sale
  // de una cuenta que ya se puede hacer acá: es un 5% del subtotal. Este
  // carrito, sin embargo, llamaba "Total estimado" al subtotal pelado, así que
  // el número grande de esta pantalla no era el que se iba a cobrar: en el
  // checkout aparecía el cargo, en el checkout aparecía el envío, y la cuenta
  // final llegaba varios miles más arriba. El envío sí depende de la dirección
  // y no se puede saber todavía; el cargo sí, y ocultarlo era gratis para
  // nosotros y caro para la confianza.
  const serviceFee = mpServiceFee(subtotal);
  const totalEstimado = subtotal + serviceFee;

  /* ── Skeleton mientras hidrata ── */
  if (!hydrated) {
    return (
      <div className="max-w-2xl mx-auto px-4 pt-safe-6 pb-32">
        <div className="flex items-center gap-3 mb-6">
          <div className="size-10 rounded-full bg-surface-container-high animate-shimmer" />
          <div className="h-6 w-32 rounded-lg bg-surface-container-high animate-shimmer" />
        </div>
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="flex items-center gap-4 py-4 border-b border-outline-variant/40"
          >
            <div className="size-16 rounded-xl bg-surface-container-high animate-shimmer shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-3/4 rounded bg-surface-container-high animate-shimmer" />
              <div className="h-4 w-1/3 rounded bg-surface-container-high animate-shimmer" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  /* ── Carrito vacío ── */
  if (items.length === 0) {
    return (
      <EmptyHero
        icon={ShoppingBag}
        title="Tu carrito está vacío"
        description="Explorá los comercios y agregá lo que se te antoje."
        action={
          <Link href="/inicio" className={buttonClasses({ size: "lg" })}>
            Ver comercios
            <ChevronRight className="size-5" />
          </Link>
        }
      />
    );
  }

  /* ── Carrito con items ── */
  return (
    <>
      {/* Contenido scrolleable */}
      <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-40">

        <PageHeader
          backHref={businessSlug ? `/comercio/${businessSlug}` : "/inicio"}
          title="Mi carrito"
          subtitle={
            businessName ? (
              <Link
                href={`/comercio/${businessSlug}`}
                className="text-label-md text-primary font-semibold truncate block"
              >
                {businessName}
              </Link>
            ) : undefined
          }
          action={
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="min-h-11 px-2 text-label-md text-on-surface-variant underline underline-offset-2 shrink-0"
            >
              Vaciar
            </button>
          }
        />

        {/* Lista de productos */}
        <div
          className="bg-surface-container-lowest rounded-2xl shadow-card divide-y divide-outline-variant/40 mb-5 overflow-hidden animate-slide-up"
          style={{ animationDelay: "60ms" }}
        >
          {items.map((item, idx) => (
            <div
              key={item.lineId}
              className="flex items-center gap-3 px-4 py-3.5 animate-fade-up"
              style={{ animationDelay: `${idx * 40 + 100}ms`, opacity: 0 }}
            >
              {/* Imagen */}
              {item.imageUrl ? (
                <div className="relative size-14 rounded-xl overflow-hidden shrink-0 bg-surface-container-high">
                  <Image
                    src={item.imageUrl}
                    alt={item.name}
                    fill
                    sizes="56px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="size-14 shrink-0">
                  <ProductImagePlaceholder size="sm" />
                </div>
              )}

              {/* Info */}
              <div className="flex-1 min-w-0">
                <p className="text-body-sm font-bold text-on-surface line-clamp-1">
                  {item.name}
                </p>
                {item.selectedOptions && item.selectedOptions.length > 0 && (
                  <p className="text-label-md text-on-surface-variant mt-0.5 line-clamp-2">
                    {item.selectedOptions.map((o) => o.name).join(", ")}
                  </p>
                )}
                <p className="text-label-md text-on-surface-variant mt-0.5">
                  {formatARS(item.price)} c/u
                </p>
                <p className="text-body-sm font-black text-primary mt-0.5">
                  {formatARS(item.price * item.quantity)}
                </p>
              </div>

              {/* Counter */}
              <div className="flex items-center gap-1 bg-surface-container rounded-full p-0.5 shrink-0">
                <button
                  type="button"
                  onClick={() => dec(item.lineId)}
                  aria-label="Quitar uno"
                  className="size-11 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center border border-outline-variant/60"
                >
                  <Minus className="size-4" />
                </button>
                <span
                  key={item.quantity}
                  className="text-body-sm font-black w-5 text-center text-on-surface animate-qty-bump"
                >
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => inc(item.lineId)}
                  aria-label="Agregar uno"
                  className="size-11 rounded-full bg-primary text-on-primary flex items-center justify-center"
                >
                  <Plus className="size-4" />
                </button>
              </div>

              {/* Eliminar */}
              <button
                type="button"
                onClick={() => remove(item.lineId)}
                aria-label={`Quitar ${item.name}`}
                className="size-11 rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container flex items-center justify-center shrink-0 transition-colors"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>

        {/* Resumen */}
        <div
          className="bg-surface-container-lowest rounded-2xl shadow-card p-5 mb-5 animate-slide-up"
          style={{ animationDelay: "200ms" }}
        >
          <h2 className="text-body-md font-bold text-on-surface mb-4">
            Resumen del pedido
          </h2>

          <div className="space-y-3">
            <div className="flex items-center justify-between text-body-sm">
              <span className="text-on-surface-variant">
                Subtotal ({items.reduce((a, i) => a + i.quantity, 0)} producto
                {items.reduce((a, i) => a + i.quantity, 0) > 1 ? "s" : ""})
              </span>
              <span className="font-semibold text-on-surface">
                {formatARS(subtotal)}
              </span>
            </div>
            {serviceFee > 0 && (
              <div className="flex items-center justify-between text-body-sm">
                <span className="text-on-surface-variant">
                  Cargo de servicio
                </span>
                <span className="font-semibold text-on-surface">
                  {formatARS(serviceFee)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-body-sm">
              <span className="text-on-surface-variant flex items-center gap-1.5">
                <Bike className="size-3.5 text-primary" />
                Costo de envío
              </span>
              <span className="text-on-surface-variant text-label-md font-semibold">
                Se calcula al confirmar
              </span>
            </div>
            <div className="flex items-center justify-between text-body-sm text-on-surface-variant">
              <span className="flex items-center gap-1.5">
                <Clock className="size-3.5 text-primary" />
                Tiempo estimado
              </span>
              <span className="font-semibold">30–45 min</span>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-outline-variant/60 flex items-start justify-between gap-3">
            <span className="text-body-md font-bold text-on-surface">
              Total estimado
            </span>
            <span className="text-right">
              <span className="block text-headline-md font-black text-primary leading-tight">
                {formatARS(totalEstimado)}
              </span>
              <span className="block text-label-md text-on-surface-variant">
                + envío
              </span>
            </span>
          </div>

          {/* El mínimo se validaba sólo en la base, así que el cliente cargaba
              el pedido, escribía el teléfono, marcaba el pin en el mapa y se
              enteraba en el último tap con el número crudo sin formato. */}
          {falta > 0 && (
            <p className="mt-3 text-body-sm bg-error-container text-on-error-container rounded-xl px-3 py-2">
              Te faltan <strong>{formatARS(falta)}</strong> para el mínimo de{" "}
              {businessName ?? "este comercio"}, que es {formatARS(minOrder ?? 0)}.
            </p>
          )}
        </div>
      </div>

      {/* ── CTA fijo abajo ── */}
      <div className="fixed bottom-[var(--piki-nav-h)] md:bottom-0 inset-x-0 z-40 bg-surface-container-lowest/90 backdrop-blur-md border-t border-outline-variant/60 px-4 pt-3 pb-3 md:pb-3">
        <div className="max-w-2xl mx-auto">
          {falta > 0 ? (
            <div
              aria-disabled
              className="flex items-center justify-between bg-surface-container-high text-on-surface-variant rounded-2xl px-5 py-4"
            >
              <span className="text-body-md font-bold">
                Te faltan {formatARS(falta)}
              </span>
              <span className="text-body-md font-black">
                {formatARS(totalEstimado)}
              </span>
            </div>
          ) : (
            <Link
              href="/checkout"
              className="piki-pressable flex items-center justify-between bg-primary text-on-primary rounded-2xl px-5 py-4 shadow-floating"
            >
              <span className="text-body-md font-bold">Ir al checkout</span>
              <span className="flex items-center gap-2 text-body-md font-black">
                {formatARS(totalEstimado)}
                <ChevronRight className="size-5" />
              </span>
            </Link>
          )}
        </div>
      </div>

      {/* ── Modal confirmar vaciar ── */}
      <Modal
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        label="¿Vaciar carrito?"
        showClose={false}
        footer={
          <div className="flex gap-3">
            <Button
              variant="secondary"
              size="lg"
              className="flex-1"
              onClick={() => setConfirmClear(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              size="lg"
              className="flex-1"
              onClick={() => {
                clear();
                setConfirmClear(false);
              }}
            >
              Vaciar
            </Button>
          </div>
        }
      >
        <div className="size-12 rounded-full bg-error-container flex items-center justify-center mx-auto mb-4">
          <Trash2 className="size-6 text-on-error-container" />
        </div>
        <h2 className="text-headline-md font-bold text-center mb-1">
          ¿Vaciar carrito?
        </h2>
        <p className="text-body-sm text-on-surface-variant text-center">
          Se van a quitar todos los productos seleccionados.
        </p>
      </Modal>
    </>
  );
}
