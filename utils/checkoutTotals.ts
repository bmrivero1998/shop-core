/**
 * Totales del checkout — espejo de `computeCheckoutTotals` del backend
 * (metritrak-workers/src/modules/stripe/helpers/cart-pricing.helper.ts).
 * El backend es quien cobra; esto solo debe mostrar lo MISMO en pantalla.
 * Si cambias una regla allá, cámbiala aquí. Todo en centavos.
 */

export interface TotalsConfig {
  origin_country?: string;
  shipping_local_cost?: number;
  shipping_intl_cost?: number;
  free_shipping_threshold?: number;
  insurance_enabled?: boolean | 0 | 1;
  insurance_percent?: number;
}

export const DEFAULT_INSURANCE_PERCENT = 2.5;
const MAX_INSURANCE_PERCENT = 20;

export interface CheckoutTotals {
  shippingCost: number;
  shippingType: 'none' | 'free_shipping' | 'local' | 'international';
  insuranceCost: number;
  total: number;
}

/** ¿El proyecto ofrece seguro de envío opcional? */
export function isInsuranceOffered(config?: TotalsConfig | null): boolean {
  return !!config?.insurance_enabled && insurancePercent(config) > 0;
}

export function insurancePercent(config?: TotalsConfig | null): number {
  const pct = Number(config?.insurance_percent ?? DEFAULT_INSURANCE_PERCENT);
  return Number.isFinite(pct) && pct > 0 && pct <= MAX_INSURANCE_PERCENT ? pct : 0;
}

/** Seguro sobre el valor de la mercancía (centavos enteros). 0 si no aplica. */
export function calculateInsurance(subtotal: number, config: TotalsConfig | null | undefined, optedIn: boolean): number {
  if (!optedIn || !isInsuranceOffered(config) || !(subtotal > 0)) return 0;
  return Math.round(subtotal * (insurancePercent(config) / 100));
}

export function computeCheckoutTotals(params: {
  subtotal: number;
  config?: TotalsConfig | null;
  destinationCountry?: string;
  /** false para servicios digitales/presenciales: sin envío ni seguro. */
  isPhysical?: boolean;
  insuranceOptIn?: boolean;
}): CheckoutTotals {
  const { subtotal, config } = params;
  const isPhysical = params.isPhysical ?? true;

  let shippingCost = 0;
  let shippingType: CheckoutTotals['shippingType'] = 'none';

  if (isPhysical && config) {
    const threshold = Number(config.free_shipping_threshold || 0);
    const origin = config.origin_country || 'MX';
    const destination = params.destinationCountry || '';

    if (threshold > 0 && subtotal >= threshold) {
      shippingType = 'free_shipping';
    } else if (destination === origin) {
      shippingCost = Number(config.shipping_local_cost || 0);
      shippingType = 'local';
    } else {
      shippingCost = Number(config.shipping_intl_cost || 0);
      shippingType = 'international';
    }
  }

  const insuranceCost = isPhysical ? calculateInsurance(subtotal, config, !!params.insuranceOptIn) : 0;

  return { shippingCost, shippingType, insuranceCost, total: subtotal + shippingCost + insuranceCost };
}
