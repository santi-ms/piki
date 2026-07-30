import { Bike, MapPin, Navigation, Pizza, Home, ShoppingBag } from "@/components/icons";

// Visual del hero de la landing (solo desktop). Sigue el mismo patrón que
// DashboardMockup/RiderMockup/PhoneMockup: tarjeta inclinada + insignias
// flotantes, en vez de una ilustración vectorial custom.
export function HeroIllustration() {
  return (
    <div className="relative w-full max-w-sm mx-auto">
      <div className="bg-surface-container-lowest rounded-3xl p-5 shadow-floating border border-outline-variant/40 -rotate-1">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-label-md text-on-surface-variant">Tu pedido</p>
            <p className="text-headline-md font-bold flex items-center gap-2">
              En camino
              <Bike className="size-5 text-primary" />
            </p>
          </div>
          <div className="bg-success-container text-on-success-container text-label-md font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-success" />
            12 min
          </div>
        </div>

        <div className="relative h-32 rounded-2xl overflow-hidden bg-gradient-to-br from-primary-container/30 to-primary/10 mb-3">
          <div className="absolute inset-0 flex items-center justify-center">
            <Navigation className="size-12 text-primary/30" />
          </div>
          <div className="absolute bottom-3 left-3 bg-surface-container-lowest rounded-full pl-2 pr-3 py-1.5 shadow-card text-label-md font-bold flex items-center gap-1">
            <MapPin className="size-3.5 text-primary" />
            Av. Sarmiento 1234
          </div>
        </div>

        <div className="bg-surface-container-low rounded-xl p-3 flex items-center gap-3">
          <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <Pizza className="size-5 text-primary" />
          </div>
          <div className="flex-1">
            <p className="text-body-sm font-bold">La Esquina Pizzería</p>
            <p className="text-label-md text-on-surface-variant">
              2 productos · $11.300
            </p>
          </div>
        </div>
      </div>

      {/* Insignias flotantes */}
      <div className="absolute -top-5 -right-5 size-14 rounded-2xl bg-primary text-on-primary shadow-floating rotate-12 flex items-center justify-center">
        <Home className="size-6" />
      </div>
      <div className="absolute -bottom-4 -left-4 size-14 rounded-2xl bg-tertiary-container text-tertiary shadow-floating rotate-6 flex items-center justify-center">
        <ShoppingBag className="size-6" />
      </div>
    </div>
  );
}
