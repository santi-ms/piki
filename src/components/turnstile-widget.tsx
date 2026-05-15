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

export function TurnstileWidget() {
  const containerRef = useRef<HTMLDivElement>(null);

  // The implicit render mode reads data-sitekey from this div automatically
  // once the script loads. No extra JS needed from us.
  useEffect(() => {
    // Force a re-render if we're inside a transitional navigation that
    // re-mounted the form: in some flows Turnstile needs an explicit reset.
    const w = (window as unknown as { turnstile?: { reset?: () => void } }).turnstile;
    if (w?.reset) {
      try {
        w.reset();
      } catch {
        // ignore
      }
    }
  }, []);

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
