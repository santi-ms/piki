import Image from "next/image";
import { Search, MapPin, ChevronDown, Star, Clock, Bike } from "@/components/icons";

export function PhoneMockup() {
  return (
    <div className="relative mx-auto w-[280px] md:w-[320px] aspect-[9/19.5]">
      {/* Phone bezel */}
      <div className="absolute inset-0 rounded-[44px] bg-on-surface shadow-[0_30px_80px_-20px_rgba(38,24,19,0.45)]">
        {/* Notch */}
        <div className="absolute top-2 left-1/2 -translate-x-1/2 w-24 h-6 bg-on-surface rounded-full z-20" />
        <div className="absolute top-3.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-on-surface-variant/40 z-20" />
        {/* Screen */}
        <div className="absolute inset-2 rounded-[36px] overflow-hidden bg-background">
          {/* Status bar */}
          <div className="h-7 flex items-end justify-between px-5 pb-1 text-[10px] font-bold text-on-surface">
            <span>9:41</span>
            <div className="flex items-center gap-1">
              <span>···</span>
              <span>📶</span>
              <span>🔋</span>
            </div>
          </div>

          {/* App content */}
          <div className="px-4 pt-3 pb-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
              Entregar en
            </p>
            <div className="flex items-center gap-1 text-on-surface">
              <span className="text-[15px] font-bold">Av. Sarmiento 1234</span>
              <ChevronDown className="size-3 text-primary" />
            </div>
          </div>

          <div className="px-4 mb-3">
            <div className="relative bg-surface-container-lowest rounded-xl px-3 py-2 shadow-card border border-outline-variant/30 flex items-center gap-2">
              <Search className="size-3.5 text-on-surface-variant" />
              <span className="text-[11px] text-on-surface-variant/70">
                ¿Qué vas a pedir hoy?
              </span>
            </div>
          </div>

          {/* Categories scroll */}
          <div className="px-4 mb-3 flex gap-2 overflow-hidden">
            {[
              { label: "Todos", emoji: "🛍️", active: true },
              { label: "Comida", emoji: "🍕" },
              { label: "Farmacia", emoji: "💊" },
              { label: "Súper", emoji: "🛒" },
            ].map((c) => (
              <div
                key={c.label}
                className={`shrink-0 flex flex-col items-center gap-1 ${
                  c.active ? "text-primary" : "text-on-surface-variant"
                }`}
              >
                <div
                  className={`size-10 rounded-full flex items-center justify-center text-lg ${
                    c.active
                      ? "bg-primary"
                      : "bg-surface-container-high"
                  }`}
                >
                  {c.emoji}
                </div>
                <span className="text-[9px] font-bold">{c.label}</span>
              </div>
            ))}
          </div>

          {/* Business card 1 */}
          <div className="px-4 mb-3">
            <div className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-card border border-outline-variant/30">
              <div className="aspect-[16/8] relative">
                <Image
                  src="https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&h=300"
                  alt="La Esquina Pizzería"
                  fill
                  sizes="280px"
                  className="object-cover"
                />
                <div className="absolute top-2 left-2 bg-surface-container-lowest/95 text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                  Comida
                </div>
              </div>
              <div className="p-2.5">
                <div className="flex items-start justify-between gap-2 mb-0.5">
                  <p className="text-[12px] font-bold leading-tight">
                    La Esquina Pizzería
                  </p>
                  <span className="shrink-0 flex items-center gap-0.5 text-[9px] font-bold">
                    <Star className="size-2.5 fill-primary text-primary" />
                    4.8
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[9px] text-on-surface-variant">
                  <span className="flex items-center gap-0.5">
                    <Clock className="size-2.5" />
                    30 min
                  </span>
                  <span className="flex items-center gap-0.5">
                    <Bike className="size-2.5" />
                    Mín $2.000
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Business card 2 */}
          <div className="px-4">
            <div className="bg-surface-container-lowest rounded-xl overflow-hidden shadow-card border border-outline-variant/30">
              <div className="aspect-[16/8] relative">
                <Image
                  src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&h=300"
                  alt="Súper Don Pepe"
                  fill
                  sizes="280px"
                  className="object-cover"
                />
                <div className="absolute top-2 left-2 bg-surface-container-lowest/95 text-[8px] font-bold px-1.5 py-0.5 rounded-full">
                  Súper
                </div>
              </div>
              <div className="p-2.5">
                <div className="flex items-start justify-between gap-2 mb-0.5">
                  <p className="text-[12px] font-bold leading-tight">
                    Súper Don Pepe
                  </p>
                  <span className="shrink-0 flex items-center gap-0.5 text-[9px] font-bold">
                    <Star className="size-2.5 fill-primary text-primary" />
                    4.4
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[9px] text-on-surface-variant">
                  <span className="flex items-center gap-0.5">
                    <Clock className="size-2.5" />
                    25 min
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating decorations */}
      <div className="absolute -top-6 -right-6 size-16 rounded-2xl bg-surface-container-lowest shadow-floating rotate-12 flex items-center justify-center text-3xl">
        🍕
      </div>
      <div className="absolute top-1/3 -left-10 animate-float-slow">
        <div className="size-14 rounded-2xl bg-surface-container-lowest shadow-floating -rotate-6 flex items-center justify-center text-2xl">
          🛒
        </div>
      </div>
      <div className="absolute -bottom-4 -right-10 size-16 rounded-2xl bg-tertiary-container text-on-tertiary-container shadow-floating rotate-6 flex items-center justify-center text-2xl">
        💊
      </div>
      <div className="absolute bottom-1/4 -left-8 size-12 rounded-2xl bg-primary text-on-primary shadow-floating rotate-12 flex items-center justify-center text-xl">
        🌻
      </div>

      {/* Ping near phone */}
      <div className="absolute top-6 -left-4 flex items-center gap-1.5 bg-surface-container-lowest text-on-surface px-3 py-1.5 rounded-full shadow-floating text-[11px] font-bold">
        <MapPin className="size-3 text-primary" />
        Oberá
      </div>
    </div>
  );
}
