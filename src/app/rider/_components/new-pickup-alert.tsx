"use client";

import { useEffect, useRef } from "react";

// Buzzes the device when the available-pickups count rises. The server
// component above re-renders via OrdersWatcher's router.refresh(), which
// changes the `count` prop — that's our edge trigger.
export function NewPickupAlert({ count }: { count: number }) {
  const prev = useRef<number | null>(null);
  useEffect(() => {
    if (prev.current !== null && count > prev.current) {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate([200, 80, 200]);
      }
    }
    prev.current = count;
  }, [count]);
  return null;
}
