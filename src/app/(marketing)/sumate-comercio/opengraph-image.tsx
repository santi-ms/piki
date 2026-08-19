import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Sumá tu comercio a Piki";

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
          background: "linear-gradient(135deg, #ea580c 0%, #ff7a1f 100%)",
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
          Piki · para comercios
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
          Más pedidos.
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
          Menos comisión.
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 56 }}>
          <Pill text="10% de comisión, y nada más" />
          <Pill text="Cobrás en efectivo" />
          <Pill text="Sin permanencia" />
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
