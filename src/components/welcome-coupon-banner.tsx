import { Gift } from "@/components/icons";

// Se aplica solo al llegar al checkout (ver checkout-form.tsx,
// WELCOME_COUPON_CODE) — esta card es solo el aviso, no hay nada para
// tocar acá. El home ya decide si mostrarla (hasAvailableWelcomeCoupon en
// src/lib/queries.ts se oculta si el usuario ya lo usó).
export function WelcomeCouponBanner() {
  return (
    <div className="px-4 md:px-12 mb-6">
      <div
        className="relative overflow-hidden rounded-2xl p-5 text-on-primary shadow-floating"
        style={{ background: "linear-gradient(135deg, #F04E00 0%, #C73E00 100%)" }}
      >
        <div className="flex items-center gap-4">
          <div className="size-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Gift className="size-6" />
          </div>
          <div className="min-w-0">
            <p className="text-label-md font-semibold text-on-primary/80 uppercase tracking-wide">
              Cupón de bienvenida
            </p>
            <p className="text-headline-md font-black leading-tight">
              Tenés $2500 OFF
            </p>
            <p className="text-body-sm text-on-primary/90 mt-0.5">
              En tu primer pedido · se aplica solo al pagar
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
