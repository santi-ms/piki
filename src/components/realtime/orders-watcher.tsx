"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Generic realtime watcher for the orders table. Debouncea los refresh
// para no disparar 5 re-fetches en serie cuando varios pedidos cambian
// estado en 100ms (caso comun en /admin con varios pedidos activos).
export function OrdersWatcher({
  channel,
  filter,
}: {
  channel: string;
  filter?: string;
}) {
  const router = useRouter();
  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const requestRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        router.refresh();
      }, 300);
    };
    const ch = supabase
      .channel(channel)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          ...(filter ? { filter } : {}),
        },
        requestRefresh,
      )
      .subscribe();
    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(ch);
    };
  }, [channel, filter, router]);
  return null;
}
