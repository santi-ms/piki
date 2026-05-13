import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Phone, MapPin, LifeBuoy, Clock, ChevronRight } from "@/components/icons";

export const metadata: Metadata = {
  title: "Contacto · Piki",
  description:
    "Cómo contactarnos en Piki: email, WhatsApp, chat de soporte y formas de sumarte como comercio o rider.",
};

export default function ContactoPage() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="px-6 py-5 border-b border-outline-variant/40">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <Link
            href="/"
            className="text-headline-md text-primary font-black"
          >
            Piki
          </Link>
          <Link
            href="/inicio"
            className="text-body-sm font-semibold text-primary hover:underline"
          >
            Abrir Piki
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-6 py-10 md:py-14">
        <h1 className="text-headline-xl font-bold mb-2">Contacto</h1>
        <p className="text-body-md text-on-surface-variant mb-10">
          Escribinos por donde te quede más cómodo. Atendemos personas, no
          bots.
        </p>

        <section className="grid sm:grid-cols-2 gap-4 mb-10">
          <ContactCard
            icon={<Mail className="size-5" />}
            label="Email"
            value="hola@piki.ar"
            href="mailto:hola@piki.ar"
          />
          <ContactCard
            icon={<Phone className="size-5" />}
            label="WhatsApp"
            value="+54 9 3755 XXXXXX"
            href="https://wa.me/5493755000000"
          />
          <ContactCard
            icon={<Clock className="size-5" />}
            label="Horario de atención"
            value="Lun a Sáb, 10 a 22 hs"
          />
          <ContactCard
            icon={<MapPin className="size-5" />}
            label="Dónde estamos"
            value="Oberá, Misiones — Argentina"
          />
        </section>

        <section className="bg-primary-container/20 rounded-3xl p-6 md:p-8 mb-10">
          <div className="flex items-start gap-4">
            <div className="shrink-0 size-12 rounded-full bg-primary text-on-primary flex items-center justify-center">
              <LifeBuoy className="size-6" />
            </div>
            <div className="flex-1">
              <p className="text-headline-md font-bold mb-1">
                ¿Tenés un problema con un pedido?
              </p>
              <p className="text-body-md text-on-surface-variant mb-4">
                Lo más rápido es escribirnos por el chat de soporte in-app. Lo
                ve un humano del equipo de Piki.
              </p>
              <Link
                href="/perfil/soporte"
                className="inline-flex items-center gap-2 bg-primary text-on-primary font-bold px-5 py-3 rounded-full text-body-sm"
              >
                Abrir chat de soporte
                <ChevronRight className="size-4" />
              </Link>
            </div>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 gap-4">
          <CTACard
            title="Sumá tu comercio"
            desc="Vendé más, con comisiones justas y soporte local."
            href="/registro?tipo=comercio"
            cta="Registrar comercio"
          />
          <CTACard
            title="Trabajá como rider"
            desc="Cobrás por entrega, elegís cuándo trabajar."
            href="/registro?tipo=repartidor"
            cta="Sumarme como rider"
          />
        </section>
      </main>
    </div>
  );
}

function ContactCard({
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
    <div className="flex items-start gap-3 bg-surface-container-lowest rounded-2xl p-4 shadow-card border border-outline-variant/30 h-full">
      <div className="size-10 rounded-full bg-primary-container/30 text-primary flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-label-md text-on-surface-variant">{label}</p>
        <p className="text-body-md font-semibold">{value}</p>
      </div>
    </div>
  );
  if (href) {
    return (
      <a href={href} className="block hover:opacity-90">
        {inner}
      </a>
    );
  }
  return inner;
}

function CTACard({
  title,
  desc,
  href,
  cta,
}: {
  title: string;
  desc: string;
  href: string;
  cta: string;
}) {
  return (
    <Link
      href={href}
      className="block bg-surface-container-lowest rounded-2xl p-5 shadow-card border border-outline-variant/30 hover:-translate-y-0.5 transition-transform"
    >
      <p className="text-body-lg font-bold mb-1">{title}</p>
      <p className="text-body-sm text-on-surface-variant mb-3">{desc}</p>
      <span className="inline-flex items-center gap-1 text-body-sm font-bold text-primary">
        {cta}
        <ChevronRight className="size-4" />
      </span>
    </Link>
  );
}
