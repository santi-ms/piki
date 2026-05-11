import type { Metadata } from "next";
import { LegalShell } from "../_components/legal-shell";

export const metadata: Metadata = {
  title: "Sobre Piki · Piki",
  description: "Quiénes somos y por qué Piki nació en Oberá.",
};

export default function SobrePage() {
  return (
    <LegalShell title="Sobre Piki">
      <p>
        Piki nace en Oberá con una idea simple: que pedir a domicilio sea fácil,
        rápido y justo para todos. Para vos como cliente, para el comercio del
        barrio que vende, y para el rider que entrega.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">
        Por qué hace falta
      </h2>
      <p>
        Las apps grandes cobran comisiones altas y no dejan plata en la ciudad.
        En Oberá hay decenas de comercios que entregan a pulmón, por WhatsApp.
        Piki centraliza eso en un solo lugar, con tecnología buena y comisiones
        sanas.
      </p>

      <h2 className="text-headline-md font-bold mt-8 mb-2">Cómo nos vemos</h2>
      <ul className="list-disc pl-5 space-y-1">
        <li>Comisiones razonables para los comercios.</li>
        <li>Repartidores con condiciones claras y rating del cliente.</li>
        <li>Soporte humano, en horario decente, hablado.</li>
        <li>Una app que se siente local, no copiada.</li>
      </ul>

      <h2 className="text-headline-md font-bold mt-8 mb-2">Equipo</h2>
      <p>
        Somos un equipo chico de Oberá que escucha a sus comercios y a sus
        clientes. Si tenés ideas, escribinos.
      </p>
    </LegalShell>
  );
}
