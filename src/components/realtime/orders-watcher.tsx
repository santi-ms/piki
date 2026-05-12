"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Generic realtime watcher for the orders table.
// Subscribes to INSERT / UPDATE / DELETE on the channel and triggers a router
// refresh so the Server Component above re-fetches.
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
        () => router.refresh(),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [channel, filter, router]);
  return null;
}
