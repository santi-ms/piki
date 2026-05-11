import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Piki — Tu delivery en Oberá",
  description:
    "Pedí comida, farmacia, supermercado y más en Oberá. Repartidores locales, comisión justa para los comercios, listo en 30 minutos.",
};

export default function LandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="bg-background text-on-surface">{children}</div>;
}
