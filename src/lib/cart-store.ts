"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { trackPixelEvent } from "@/components/meta-pixel";

export type CartItem = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
};

export type CartState = {
  businessId: string | null;
  businessName: string | null;
  businessSlug: string | null;
  items: CartItem[];
  // owner del carrito: id del user que lo creó. El cart vive en
  // localStorage; sin esto, dos usuarios distintos en el mismo browser
  // comparten el carrito (privacidad / pedido mezclado).
  ownerId: string | null;
  add: (
    business: { id: string; name: string; slug: string },
    item: Omit<CartItem, "quantity">,
  ) => void;
  inc: (productId: string) => void;
  dec: (productId: string) => void;
  remove: (productId: string) => void;
  clear: () => void;
  replaceWith: (
    business: { id: string; name: string; slug: string },
    items: CartItem[],
  ) => void;
  // Llamado por <CartOwnerGuard> cuando cambia la sesión. Si el owner
  // anterior no matchea el nuevo user, limpia el cart.
  syncOwner: (userId: string | null) => void;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      businessId: null,
      businessName: null,
      businessSlug: null,
      items: [],
      ownerId: null,
      add: (business, item) => {
        const state = get();
        if (state.businessId && state.businessId !== business.id) {
          if (
            !confirm(
              "Tu carrito tiene productos de otro comercio. ¿Vaciar y empezar uno nuevo?",
            )
          )
            return;
          set({
            businessId: business.id,
            businessName: business.name,
            businessSlug: business.slug,
            items: [{ ...item, quantity: 1 }],
          });
          trackPixelEvent("AddToCart", {
            content_ids: [item.productId],
            content_name: item.name,
            content_type: "product",
            value: item.price,
            currency: "ARS",
          });
          return;
        }
        const existing = state.items.find((i) => i.productId === item.productId);
        if (existing) {
          set({
            items: state.items.map((i) =>
              i.productId === item.productId
                ? { ...i, quantity: i.quantity + 1 }
                : i,
            ),
          });
        } else {
          set({
            businessId: business.id,
            businessName: business.name,
            businessSlug: business.slug,
            items: [...state.items, { ...item, quantity: 1 }],
          });
          trackPixelEvent("AddToCart", {
            content_ids: [item.productId],
            content_name: item.name,
            content_type: "product",
            value: item.price,
            currency: "ARS",
          });
        }
      },
      inc: (productId) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i,
          ),
        })),
      dec: (productId) =>
        set((s) => {
          const next = s.items
            .map((i) =>
              i.productId === productId
                ? { ...i, quantity: i.quantity - 1 }
                : i,
            )
            .filter((i) => i.quantity > 0);
          return {
            items: next,
            ...(next.length === 0
              ? { businessId: null, businessName: null, businessSlug: null }
              : {}),
          };
        }),
      remove: (productId) =>
        set((s) => {
          const next = s.items.filter((i) => i.productId !== productId);
          return {
            items: next,
            ...(next.length === 0
              ? { businessId: null, businessName: null, businessSlug: null }
              : {}),
          };
        }),
      clear: () =>
        set({
          businessId: null,
          businessName: null,
          businessSlug: null,
          items: [],
        }),
      replaceWith: (business, items) => {
        const state = get();
        // Si hay items de otro comercio, confirmar antes de pisar.
        if (
          state.businessId &&
          state.businessId !== business.id &&
          state.items.length > 0
        ) {
          if (
            !confirm(
              "Tu carrito tiene productos de otro comercio. ¿Vaciar y repetir el pedido?",
            )
          ) {
            return;
          }
        }
        set({
          businessId: business.id,
          businessName: business.name,
          businessSlug: business.slug,
          items,
        });
      },
      syncOwner: (userId) => {
        const state = get();
        if (state.ownerId !== userId) {
          set({
            businessId: null,
            businessName: null,
            businessSlug: null,
            items: [],
            ownerId: userId,
          });
        }
      },
    }),
    { name: "piki-cart-v1" },
  ),
);
