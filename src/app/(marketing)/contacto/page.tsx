import type { Metadata } from "next";
import { LegalShell } from "../_components/legal-shell";
import { Mail, Phone, MapPin } from "@/components/icons";

export const metadata: Metadata = {
  title: "Contacto · Piki",
  description: "Hablá con el equipo de Piki en Oberá.",
};

export default function ContactoPage() {
  return (
    <LegalShell title="Contacto">
      <p>
        ¿Tenés una duda, queja o querés sumar tu comercio? Estos son los
        canales:
      </p>

      <ul className="grid sm:grid-cols-2 gap-4 list-none pl-0 not-prose">
        <Item
          icon={<Mail className="size-5" />}
          label="Email"
          value="hola@piki.com.ar"
          href="mailto:hola@piki.com.ar"
        />
        <Item
          icon={<Phone className="size-5" />}
          label="WhatsApp"
          value="+54 9 3755 ..."
          href="https://wa.me/5493755000000"
        />
        <Item
          icon={<MapPin className="size-5" />}
          label="Oficina"
          value="Oberá, Misiones — Argentina"
        />
      </ul>

      <p className="text-on-surface-variant text-body-sm mt-8">
        Respondemos de lunes a sábado, de 9 a 21 hs.
      </p>
    </LegalShell>
  );
}

function Item({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href?: string;
}) {
  const inner = (
    <div className="flex items-start gap-3 bg-surface-container-lowest rounded-2xl p-4 shadow-card">
      <div className="size-10 rounded-full bg-primary-container/20 text-primary flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-label-md text-on-surface-variant">{label}</p>
        <p className="text-body-md font-semibold">{value}</p>
      </div>
    </div>
  );
  return (
    <li>
      {href ? (
        <a href={href} className="block hover:opacity-90">
          {inner}
        </a>
      ) : (
        inner
      )}
    </li>
  );
}
