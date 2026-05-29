"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";

// Renders Cloudflare Turnstile widget that drops a `cf-turnstile-response`
// hidden input into the surrounding <form>. The server action verifies it
// against Cloudflare via TURNSTILE_SECRET_KEY.
//
// In Managed mode Turnstile is mostly invisible — humans see nothing, bots
// see a challenge. The widget only appears physically (a small badge) when
// Cloudflare decides to show it.
//
// Notes:
//   - If NEXT_PUBLIC_TURNSTILE_SITE_KEY is missing (dev), we render nothing
//     and the server falls back to "verify returns true".
//   - The default container ends up small; we constrain width so it fits
//     into our auth cards on mobile.
const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export function TurnstileWidget({ resetKey }: { resetKey?: unknown } = {}) {
  const containerRef = useRef<HTMLDivElement>(null);

  // Reset the widget whenever resetKey changes (e.g. a failed login attempt).
  // Turnstile tokens are single-use: after a server error the old token is
  // consumed and we need a fresh one before the user can retry.
  useEffect(() => {
    const w = (window as unknown as { turnstile?: { reset?: (el?: Element | null) => void } }).turnstile;
    if (w?.reset) {
      try {
        w.reset(containerRef.current);
      } catch {
        // ignore
      }
    }
  }, [resetKey]);

  if (!SITE_KEY) return null;

  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js"
        strategy="afterInteractive"
      />
      <div
        ref={containerRef}
        className="cf-turnstile flex justify-center"
        data-sitekey={SITE_KEY}
        data-theme="light"
        data-size="flexible"
      />
    </>
  );
}
