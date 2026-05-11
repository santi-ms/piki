import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Piki — Tu delivery en Oberá";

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
          Piki
        </div>
        <div
          style={{
            fontSize: 96,
            fontWeight: 900,
            lineHeight: 1,
            letterSpacing: -3,
            marginBottom: 24,
          }}
        >
          Pedí lo de tu cuadra.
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
          Sin moverte.
        </div>
        <div style={{ marginTop: 48, fontSize: 32, opacity: 0.85 }}>
          Comida, farmacia, súper y más en Oberá. En 30 minutos.
        </div>
      </div>
    ),
    size,
  );
}
