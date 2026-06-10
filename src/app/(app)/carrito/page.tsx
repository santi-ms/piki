"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Plus,
  Minus,
  X,
  ShoppingBag,
  Bike,
  Clock,
} from "@/components/icons";
import { ProductImagePlaceholder } from "@/components/product-image-placeholder";
import { useCart } from "@/lib/cart-store";
import { formatARS } from "@/lib/utils";

export default function CartPage() {
  const [hydrated, setHydrated] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  useEffect(() => setHydrated(true), []);

  const items = useCart((s) => s.items);
  const businessName = useCart((s) => s.businessName);
  const businessSlug = useCart((s) => s.businessSlug);
  const inc = useCart((s) => s.inc);
  const dec = useCart((s) => s.dec);
  const remove = useCart((s) => s.remove);
  const clear = useCart((s) => s.clear);

  const subtotal = items.reduce((acc, i) => acc + i.quantity * i.price, 0);

  if (!hydrated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="size-10 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="px-4 md:px-12 py-12 max-w-2xl mx-auto text-center">
        <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4">
          <ShoppingBag className="size-9 text-on-surface-variant" />
        </div>
        <h1 className="text-headline-lg font-bold text-on-surface mb-2">
          Tu carrito está vacío
        </h1>
        <p className="text-body-md text-on-surface-variant mb-6">
          Explorá los comercios y agregá productos para empezar tu pedido.
        </p>
        <Link
          href="/inicio"
          className="inline-flex items-center gap-2 bg-primary text-on-primary px-6 py-3 rounded-full font-semibold"
        >
          Ver comercios
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 md:px-8 py-6">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href={businessSlug ? `/comercio/${businessSlug}` : "/"}
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-headline-lg font-bold text-on-surface">
            Tu carrito
          </h1>
          {businessName ? (
            <p className="text-body-sm text-on-surface-variant">
              Pedido de{" "}
              <Link
                href={`/comercio/${businessSlug}`}
                className="text-primary font-semibold"
              >
                {businessName}
              </Link>
            </p>
          ) : null}
        </div>
      </div>

      <ul className="space-y-3 mb-8">
        {items.map((item) => (
          <li
            key={item.productId}
            className="flex items-center gap-3 bg-surface-container-lowest rounded-xl p-3 shadow-card"
          >
            {item.imageUrl ? (
              <div className="relative size-16 rounded-lg overflow-hidden bg-surface-container-high shrink-0">
                <Image
                  src={item.imageUrl}
                  alt={item.name}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </div>
            ) : (
              <ProductImagePlaceholder size="sm" />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-body-md font-semibold text-on-surface line-clamp-1">
                {item.name}
              </p>
              <p className="text-body-sm text-on-surface-variant">
                {formatARS(item.price)} c/u
              </p>
            </div>
            <div className="flex items-center gap-1.5 bg-surface-container rounded-full p-1">
              <button
                type="button"
                onClick={() => dec(item.productId)}
                className="size-10 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center"
                aria-label="Quitar uno"
              >
                <Minus className="size-4" />
              </button>
              <span className="text-body-md font-bold w-5 text-center">
                {item.quantity}
              </span>
              <button
                type="button"
                onClick={() => inc(item.productId)}
                className="size-10 rounded-full bg-primary text-on-primary flex items-center justify-center"
                aria-label="Agregar uno"
              >
                <Plus className="size-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => remove(item.productId)}
              className="size-8 rounded-full text-on-surface-variant hover:bg-error-container hover:text-on-error-container flex items-center justify-center"
              aria-label={`Quitar ${item.name}`}
            >
              <X className="size-4" />
            </button>
          </li>
        ))}
      </ul>

      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-6">
        <h3 className="text-headline-md font-semibold mb-3">Subtotal</h3>
        <p className="text-headline-lg font-bold text-primary">
          {formatARS(subtotal)}
        </p>
        <p className="text-label-md text-on-surface-variant mt-2 flex items-center gap-1.5">
          <Bike className="size-3.5" />
          El envío se calcula según la distancia en el siguiente paso.
        </p>
        <p className="text-label-md text-on-surface-variant flex items-center gap-1.5">
          <Clock className="size-3.5" />
          Tiempo estimado de entrega: 30–45 min
        </p>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => setConfirmClear(true)}
          className="px-5 py-3 rounded-full text-body-md font-semibold text-on-surface-variant bg-surface-container hover:bg-surface-container-high"
        >
          Vaciar
        </button>
        <Link
          href="/checkout"
          className="flex-1 bg-primary text-on-primary px-5 py-3 rounded-full text-body-md font-bold text-center"
        >
          Ir al checkout
        </Link>
      </div>
      <p className="text-label-md text-center text-on-surface-variant mt-3">
        El envío se calcula al confirmar.
      </p>

      {/* Confirmación vaciar carrito */}
      {confirmClear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-surface-container-lowest rounded-3xl shadow-floating w-full max-w-xs p-6 animate-fade-up">
            <h2 className="text-headline-md font-bold mb-2">¿Vaciar carrito?</h2>
            <p className="text-body-sm text-on-surface-variant mb-6">
              Se van a quitar todos los productos. Esta acción no se puede deshacer.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="flex-1 py-3 rounded-full text-body-md font-semibold bg-surface-container text-on-surface"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => { clear(); setConfirmClear(false); }}
                className="flex-1 py-3 rounded-full text-body-md font-bold bg-error text-on-error"
              >
                Vaciar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
