"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { trackPixelEvent } from "@/components/meta-pixel";

// Una opción elegida, con la misma forma que el snapshot que guarda el
// backend en order_items.selected_options (option_id, name, group, price_delta).
// Así el carrito, el checkout y el pedido hablan el mismo idioma.
export type SelectedOption = {
  option_id: string;
  name: string;
  group: string;
  price_delta: number;
};

export type CartItem = {
  // Clave de la línea del carrito. Para un producto SIN opciones es el propio
  // productId (compatibilidad hacia atrás). Con opciones, es productId + las
  // opciones elegidas, de modo que el mismo producto con distintas opciones
  // (ej: pizza grande vs chica) convive como dos líneas separadas.
  lineId: string;
  productId: string;
  name: string;
  // Precio EFECTIVO por unidad = precio base + suma de los deltas de las
  // opciones elegidas. Todo el resto del código hace price * quantity, así
  // que guardando el efectivo no hay que tocar ningún cálculo.
  price: number;
  quantity: number;
  imageUrl?: string | null;
  selectedOptions?: SelectedOption[];
};

// Item nuevo que se agrega al carrito (sin cantidad ni lineId — se calculan
// dentro del store).
export type CartLineInput = Omit<CartItem, "quantity" | "lineId">;

// Deriva la clave de línea a partir del producto + las opciones elegidas.
// Ordena los ids para que el orden de selección no genere líneas distintas.
export function makeLineId(
  productId: string,
  selectedOptions?: SelectedOption[] | null,
): string {
  if (!selectedOptions || selectedOptions.length === 0) return productId;
  const ids = selectedOptions.map((o) => o.option_id).sort();
  return `${productId}|${ids.join(",")}`;
}

// Normaliza un item que puede venir sin lineId (carritos viejos en
// localStorage, o el reordenar un pedido pasado).
function normalizeItem(item: Omit<CartItem, "lineId"> & { lineId?: string }): CartItem {
  return {
    ...item,
    lineId: item.lineId ?? makeLineId(item.productId, item.selectedOptions),
  };
}

// Los datos del comercio que el carrito necesita recordar. El mínimo viaja acá
// porque el carrito tiene que poder avisar cuánto falta sin volver a consultar
// el comercio: antes el mínimo sólo se validaba en la base, y el cliente se
// enteraba en el último tap del checkout con el número crudo sin formato.
export type CartBusiness = {
  id: string;
  name: string;
  slug: string;
  minOrderAmount: number | null;
};

export type CartState = {
  businessId: string | null;
  businessName: string | null;
  businessSlug: string | null;
  businessMinOrder: number | null;
  items: CartItem[];
  // owner del carrito: id del user que lo creó. El cart vive en
  // localStorage; sin esto, dos usuarios distintos en el mismo browser
  // comparten el carrito (privacidad / pedido mezclado).
  ownerId: string | null;
  add: (
    business: CartBusiness,
    item: CartLineInput,
    quantity?: number,
  ) => void;
  inc: (lineId: string) => void;
  dec: (lineId: string) => void;
  remove: (lineId: string) => void;
  clear: () => void;
  replaceWith: (
    business: CartBusiness,
    items: (Omit<CartItem, "lineId"> & { lineId?: string })[],
  ) => void;
  // Llamado por <CartOwnerGuard> cuando cambia la sesión. Si el owner
  // anterior no matchea el nuevo user, limpia el cart. Excepción: un carrito
  // sin owner (armado sin sesión) lo adopta el user que se loguea.
  syncOwner: (userId: string | null) => void;
  // Ciudad en la que se armó el carrito. Los comercios son de una sola ciudad,
  // así que un carrito de Oberá no tiene sentido con El Dorado elegida.
  citySlug: string | null;
  syncCity: (citySlug: string | null) => void;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      businessId: null,
      businessName: null,
      businessSlug: null,
      businessMinOrder: null,
      items: [],
      ownerId: null,
      add: (business, item, quantity = 1) => {
        const state = get();
        const lineId = makeLineId(item.productId, item.selectedOptions);
        const qty = Math.max(1, Math.floor(quantity));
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
            businessMinOrder: business.minOrderAmount,
            items: [{ ...item, lineId, quantity: qty }],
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
        const existing = state.items.find((i) => i.lineId === lineId);
        if (existing) {
          set({
            items: state.items.map((i) =>
              i.lineId === lineId
                ? { ...i, quantity: i.quantity + qty }
                : i,
            ),
          });
        } else {
          set({
            businessId: business.id,
            businessName: business.name,
            businessSlug: business.slug,
            businessMinOrder: business.minOrderAmount,
            items: [...state.items, { ...item, lineId, quantity: qty }],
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
      inc: (lineId) =>
        set((s) => ({
          items: s.items.map((i) =>
            i.lineId === lineId ? { ...i, quantity: i.quantity + 1 } : i,
          ),
        })),
      dec: (lineId) =>
        set((s) => {
          const next = s.items
            .map((i) =>
              i.lineId === lineId
                ? { ...i, quantity: i.quantity - 1 }
                : i,
            )
            .filter((i) => i.quantity > 0);
          return {
            items: next,
            ...(next.length === 0
              ? { businessId: null, businessName: null, businessSlug: null, businessMinOrder: null }
              : {}),
          };
        }),
      remove: (lineId) =>
        set((s) => {
          const next = s.items.filter((i) => i.lineId !== lineId);
          return {
            items: next,
            ...(next.length === 0
              ? { businessId: null, businessName: null, businessSlug: null, businessMinOrder: null }
              : {}),
          };
        }),
      clear: () =>
        set({
          businessId: null,
          businessName: null,
          businessSlug: null,
          businessMinOrder: null,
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
          businessMinOrder: business.minOrderAmount,
          items: items.map(normalizeItem),
        });
      },
      citySlug: null,
      // Cambiar de ciudad dejaba el carrito intacto: el home pasaba a mostrar
      // los comercios de la ciudad nueva pero el carrito flotante seguía con el
      // pedido de la anterior, y dejaba avanzar hasta el checkout para morir
      // recién en el control de cobertura.
      syncCity: (citySlug) => {
        const state = get();
        if (state.citySlug === citySlug) return;
        // Sin ciudad entrante no se puede concluir nada: pasa en cualquier
        // pantalla que se renderice antes de que la cookie esté disponible.
        // Vaciar acá le comería el carrito a alguien que no cambió de ciudad.
        if (citySlug === null) return;
        // Primera vez que se registra la ciudad (o carrito vacío): solo anotarla.
        if (state.citySlug === null || state.items.length === 0) {
          set({ citySlug });
          return;
        }
        set({
          businessId: null,
          businessName: null,
          businessSlug: null,
          businessMinOrder: null,
          items: [],
          citySlug,
        });
      },
      syncOwner: (userId) => {
        const state = get();
        if (state.ownerId === userId) return;

        // Carrito armado sin sesión (ownerId null): es del mismo que se acaba
        // de loguear, así que lo adopta en vez de perderlo. Sin esto, todo
        // cliente nuevo pierde el carrito al pasar por /iniciar-sesion camino
        // al checkout — justo en su primer pedido.
        if (state.ownerId === null && userId !== null) {
          set({ ownerId: userId });
          return;
        }

        set({
          businessId: null,
          businessName: null,
          businessSlug: null,
          businessMinOrder: null,
          items: [],
          ownerId: userId,
        });
      },
    }),
    {
      name: "piki-cart-v1",
      version: 1,
      // Carritos guardados antes de las opciones no tienen lineId. Al migrar,
      // le damos a cada item un lineId = productId (equivalente a "sin
      // opciones"), así inc/dec/remove siguen funcionando sin romper nada.
      migrate: (persisted, version) => {
        const s = persisted as CartState | undefined;
        if (s && Array.isArray(s.items) && version < 1) {
          s.items = s.items.map((i) =>
            normalizeItem(i as Omit<CartItem, "lineId"> & { lineId?: string }),
          );
        }
        return s as CartState;
      },
    },
  ),
);
