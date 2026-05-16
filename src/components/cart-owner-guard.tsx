"use client";

import { useEffect } from "react";
import { useCart } from "@/lib/cart-store";

// Sincroniza el owner del cart con el user actual. Si user A se desloguea
// y user B entra en el mismo browser, B no ve el cart de A (se vacía).
// Si A vuelve, idem: como el cart estaba en B, se vacía y arranca de cero.
// La alternativa (mantener carts independientes por user) complica el store
// sin valor: el caso de uso típico es 1 user por dispositivo.
export function CartOwnerGuard({ userId }: { userId: string | null }) {
  const syncOwner = useCart((s) => s.syncOwner);

  useEffect(() => {
    syncOwner(userId);
  }, [userId, syncOwner]);

  return null;
}
