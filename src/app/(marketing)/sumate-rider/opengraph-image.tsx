import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Sumate como rider de Piki";

export default function OG() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 100px",
          background: "linear-gradient(135deg, #155e5e 0%, #1f8a8a 100%)",
          color: "white",
        }}
      >
        <div
          style={{
            fontSize: 32,
            fontWeight: 700,
            letterSpacing: 8,
            opacity: 0.85,
            textTransform: "uppercase",
            marginBottom: 24,
          }}
        >
          Piki · para riders
        </div>
        <div
          style={{
            fontSize: 96,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: -3,
            marginBottom: 16,
          }}
        >
          Trabajá cuando quieras.
        </div>
        <div
          style={{
            fontSize: 96,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: -3,
            opacity: 0.9,
          }}
        >
          Cobrá al toque.
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 56 }}>
          <Pill text="Efectivo en cada entrega" />
          <Pill text="Sin turnos mínimos" />
          <Pill text="En Misiones" />
        </div>
      </div>
    ),
    size,
  );
}

function Pill({ text }: { text: string }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        background: "rgba(255,255,255,0.18)",
        borderRadius: 9999,
        padding: "12px 24px",
        fontSize: 24,
        fontWeight: 700,
      }}
    >
      {text}
    </div>
  );
}
