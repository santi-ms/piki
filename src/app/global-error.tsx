"use client";

// Last-resort error boundary: runs when the root layout itself crashes.
// Must render its own <html> + <body> because no layout is wrapping it.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="es-AR">
      <body
        style={{
          fontFamily:
            "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
          background: "#fff8f6",
          color: "#261813",
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem",
        }}
      >
        <div
          style={{
            background: "#ffffff",
            borderRadius: "1rem",
            padding: "2rem",
            maxWidth: "28rem",
            width: "100%",
            textAlign: "center",
            boxShadow: "0 4px 12px rgba(0,0,0,0.05)",
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              margin: "0 auto 1rem",
              borderRadius: "50%",
              background: "#ffdad6",
              color: "#93000a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 28,
              fontWeight: 900,
            }}
          >
            !
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 700, marginBottom: 8 }}>
            Algo se rompió de este lado
          </h1>
          <p
            style={{
              fontSize: 16,
              color: "#5a4137",
              marginBottom: 20,
              lineHeight: 1.4,
            }}
          >
            Refrescá la página. Si sigue fallando, escribinos a soporte.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              background: "#ea580c",
              color: "#ffffff",
              fontWeight: 700,
              padding: "12px 20px",
              borderRadius: 9999,
              border: "none",
              cursor: "pointer",
            }}
          >
            Reintentar
          </button>
          {error.digest ? (
            <p style={{ fontSize: 12, color: "#8e7165", marginTop: 16 }}>
              Código: {error.digest}
            </p>
          ) : null}
        </div>
      </body>
    </html>
  );
}
