"use client";

import { useEffect } from "react";
import { useCart } from "@/lib/cart-store";

// Mantiene el carrito alineado con quién está mirando y desde dónde.
//
// Sesión: si user A se desloguea y user B entra en el mismo browser, B no ve
// el cart de A (se vacía). Un carrito armado SIN sesión lo adopta el user que
// se loguea, en vez de perderse camino al checkout.
//
// Ciudad: los comercios pertenecen a una sola ciudad, así que al cambiar de
// ciudad el carrito de la anterior ya no se puede pedir. Se vacía acá en vez
// de dejar que el cliente llegue al checkout y rebote en el control de
// cobertura sin entender por qué.
export function CartOwnerGuard({
  userId,
  citySlug = null,
}: {
  userId: string | null;
  citySlug?: string | null;
}) {
  const syncOwner = useCart((s) => s.syncOwner);
  const syncCity = useCart((s) => s.syncCity);

  useEffect(() => {
    syncOwner(userId);
  }, [userId, syncOwner]);

  useEffect(() => {
    syncCity(citySlug);
  }, [citySlug, syncCity]);

  return null;
}
