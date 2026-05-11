import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #ea580c 0%, #ff7a1f 100%)",
          color: "white",
          fontSize: 320,
          fontWeight: 900,
          letterSpacing: -16,
        }}
      >
        P
      </div>
    ),
    size,
  );
}
