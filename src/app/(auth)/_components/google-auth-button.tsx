"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Google Identity Services (GIS) flow. The browser talks directly to Google
// to get an ID token; that token is then handed to Supabase via
// signInWithIdToken. Google's consent UI ends up showing OUR domain
// (piki.ar) instead of the supabase.co host — that's the whole point of
// using this flow instead of supabase.auth.signInWithOAuth.
type GoogleId = {
  initialize: (config: {
    client_id: string;
    callback: (resp: { credential: string }) => void;
    nonce: string;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: "standard" | "icon";
      theme?: "outline" | "filled_blue" | "filled_black";
      size?: "large" | "medium" | "small";
      text?: "signin_with" | "signup_with" | "continue_with" | "signin";
      shape?: "rectangular" | "pill" | "circle" | "square";
      logo_alignment?: "left" | "center";
      width?: number;
      locale?: string;
    },
  ) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

export function GoogleAuthButton({ next }: { next?: string }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [scriptReady, setScriptReady] = useState(false);

  useEffect(() => {
    if (!scriptReady || !window.google || !containerRef.current || !CLIENT_ID) {
      return;
    }
    let cancelled = false;

    (async () => {
      // We send a hashed nonce to Google so it ends up inside the JWT, and
      // pass the raw value to Supabase. Supabase verifies the JWT's nonce
      // claim equals sha256(raw) — protects against token replay.
      const rawNonce = crypto.randomUUID();
      const hashedNonce = await sha256(rawNonce);
      if (cancelled || !containerRef.current) return;

      window.google!.accounts.id.initialize({
        client_id: CLIENT_ID,
        nonce: hashedNonce,
        callback: async ({ credential }) => {
          if (cancelled) return;
          const supabase = createClient();
          const { data, error: signInError } =
            await supabase.auth.signInWithIdToken({
              provider: "google",
              token: credential,
              nonce: rawNonce,
            });
          if (signInError) {
            setError(signInError.message);
            return;
          }
          const target = await resolveTarget(data.user?.id, next);
          router.refresh();
          router.push(target);
        },
        auto_select: false,
        cancel_on_tap_outside: true,
      });

      // Clear any previous render so React StrictMode double-mounts don't
      // stack multiple buttons.
      containerRef.current.innerHTML = "";

      window.google!.accounts.id.renderButton(containerRef.current, {
        type: "standard",
        theme: "outline",
        size: "large",
        text: "continue_with",
        shape: "pill",
        logo_alignment: "left",
        locale: "es",
        width: 320,
      });
    })();

    return () => {
      cancelled = true;
    };
  }, [scriptReady, next, router]);

  if (!CLIENT_ID) {
    return (
      <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
        Falta configurar NEXT_PUBLIC_GOOGLE_CLIENT_ID.
      </p>
    );
  }

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
      />
      <div ref={containerRef} className="flex justify-center min-h-[44px]" />
      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-2">
          {error}
        </p>
      )}
    </>
  );
}

async function sha256(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function resolveTarget(
  userId: string | undefined,
  next: string | undefined,
): Promise<string> {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  if (!userId) return "/inicio";
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  const role = data?.role as string | undefined;
  if (role === "business" || role === "admin") return "/admin";
  if (role === "rider") return "/rider";
  return "/inicio";
}
