"use client";

// Mounts once after login and initialises FCM push for the Capacitor app.
// Renders nothing — it's purely a side-effect component.

import { useEffect } from "react";
import { initCapacitorPush } from "@/lib/capacitor/push";

export function CapacitorPushInit() {
  useEffect(() => {
    initCapacitorPush().catch((err) => {
      console.error("[CapacitorPushInit]", err);
    });
    // Run once per mount (i.e. once per login session).
  }, []);

  return null;
}
