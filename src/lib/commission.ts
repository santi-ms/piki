// Comisión efectiva de un comercio, del lado del cliente.
//
// Espeja effective_commission_rate() de la base. Existe porque el panel del
// comercio muestra la comisión en tres pantallas distintas (inicio, ingresos y
// ayuda) y antes cada una rehacía la cuenta por su cuenta: al sumar la promo de
// lanzamiento por ciudad, las tres habrían quedado mintiendo en Goya.
//
// La única fuente de verdad para cobrar sigue siendo la base — esto es sólo
// para mostrar. Si se cambia una, hay que cambiar la otra.

export type ComercioParaComision = {
  commission_rate: number | string | null;
  commission_rate_bonus: number | string | null;
  commission_rate_bonus_until: string | null;
  city_ref?: {
    launch_commission_rate?: number | string | null;
    launch_commission_until?: string | null;
  } | null;
};

export type ComisionEfectiva = {
  /** Lo que paga hoy, en porcentaje del subtotal. */
  rate: number;
  /** Tarifa a la que vuelve cuando se termine todo beneficio. */
  standardRate: number;
  /** True si hoy está pagando menos que la estándar. */
  bonificada: boolean;
  /** Fin de la promo de lanzamiento de su ciudad, si le aplica. */
  promoCiudadHasta: Date | null;
  /** True si la ciudad tiene promo configurada pero todavía no se lanzó. */
  promoCiudadPendiente: boolean;
  /** Tarifa de esa promo, aunque todavía no haya arrancado. */
  promoCiudadRate: number | null;
  /**
   * Cuándo se termina el beneficio que HOY está fijando el precio.
   *
   * Puede ser el de la ciudad o el propio del comercio: manda el que ganó el
   * min(). La pantalla mostraba siempre el de la ciudad si existía, así que a
   * un comercio cuyo descuento propio era mejor le anunciaba una fecha que no
   * era la suya. null = no hay beneficio vigente.
   */
  rateHasta: Date | null;
};

const num = (v: number | string | null | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

export function comisionEfectiva(b: ComercioParaComision): ComisionEfectiva {
  const ahora = Date.now();

  const standardRate = num(b.commission_rate, 10);

  // Bonificación propia del comercio (la que se le pone al darlo de alta).
  const bonusHasta = b.commission_rate_bonus_until
    ? new Date(b.commission_rate_bonus_until)
    : null;
  const rateDelComercio =
    bonusHasta && bonusHasta.getTime() > ahora
      ? num(b.commission_rate_bonus, 10)
      : standardRate;

  // Promo de lanzamiento de la ciudad.
  const promoCiudadRate =
    b.city_ref?.launch_commission_rate === null ||
    b.city_ref?.launch_commission_rate === undefined
      ? null
      : num(b.city_ref.launch_commission_rate, 0);
  const promoHasta = b.city_ref?.launch_commission_until
    ? new Date(b.city_ref.launch_commission_until)
    : null;
  const promoVigente =
    promoCiudadRate !== null && promoHasta !== null && promoHasta.getTime() > ahora;

  // Se queda con la menor, igual que LEAST() en la base: una promo de ciudad
  // nunca puede empeorar lo que ya tenía negociado el comercio.
  const rate = promoVigente
    ? Math.min(promoCiudadRate, rateDelComercio)
    : rateDelComercio;

  // Cuál de los dos beneficios fijó el precio. Si empatan, gana el que dura
  // más: es el que de verdad marca hasta cuándo paga menos.
  const ganaLaCiudad =
    promoVigente && promoCiudadRate !== null && promoCiudadRate <= rateDelComercio;
  const bonusPropioVigente =
    bonusHasta !== null && bonusHasta.getTime() > ahora && rateDelComercio < standardRate;
  let rateHasta: Date | null = null;
  if (ganaLaCiudad && bonusPropioVigente && promoCiudadRate === rateDelComercio) {
    rateHasta =
      (promoHasta?.getTime() ?? 0) >= bonusHasta!.getTime() ? promoHasta : bonusHasta;
  } else if (ganaLaCiudad) {
    rateHasta = promoHasta;
  } else if (bonusPropioVigente) {
    rateHasta = bonusHasta;
  }

  return {
    rate,
    standardRate,
    bonificada: rate < standardRate,
    promoCiudadHasta: promoVigente ? promoHasta : null,
    promoCiudadPendiente: promoCiudadRate !== null && promoHasta === null,
    promoCiudadRate,
    rateHasta,
  };
}
