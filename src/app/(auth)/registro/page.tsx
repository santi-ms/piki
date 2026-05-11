import { SignupTabs } from "./signup-tabs";

type Tipo = "cliente" | "comercio" | "repartidor";

function normalize(tipo: string | string[] | undefined): Tipo {
  const v = Array.isArray(tipo) ? tipo[0] : tipo;
  if (v === "comercio" || v === "repartidor") return v;
  return "cliente";
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const { tipo } = await searchParams;
  return <SignupTabs initial={normalize(tipo)} />;
}
