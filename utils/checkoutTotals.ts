/**
 * Totales del checkout — espejo de `computeCheckoutTotals` del backend
 * (metritrak-workers/src/modules/stripe/helpers/cart-pricing.helper.ts).
 * El backend es quien cobra; esto solo debe mostrar lo MISMO en pantalla.
 * Si cambias una regla allá, cámbiala aquí. Todo en centavos.
 */

import {
  effectiveShippingMode,
  freeCheapestOption,
  listShippingOptions,
  ownShippingOptions,
  usesShippingOptions,
  type ShippingDestination,
  type ShippingOption,
  type ShippingSettings,
} from './shippingZones';

export interface TotalsConfig extends ShippingSettings {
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
  shippingType: 'none' | 'free_shipping' | 'local' | 'international' | 'pickup' | 'zone' | 'carrier';
  insuranceCost: number;
  total: number;
  /** Opción elegida (zonas / recoger en tienda). null en tarifa plana o mientras falta elegir. */
  shippingOption: ShippingOption | null;
  /** ¿Ya se puede mostrar el costo de envío? (hay destino y, con opciones, una elegida) */
  shippingReady: boolean;
}

type ShipLine = { price?: number; quantity: number; weight_grams?: number | null; requires_shipping?: boolean | number | null; free_shipping?: boolean; own_shipping?: boolean; free_shipping_by?: string | null };

/** ¿Esta pieza se envía? Lo que no trae el dato se envía (como el backend). */
export const lineShips = (i: ShipLine) => i.requires_shipping !== false && i.requires_shipping !== 0;

/** ¿El negocio absorbe el envío de esta pieza? La API lo manda en `free_shipping_by` ('own' o 'envia'). */
export const lineShipsFree = (i: Pick<ShipLine, 'free_shipping' | 'free_shipping_by'>) => i.free_shipping === true || i.free_shipping_by === 'own' || i.free_shipping_by === 'envia';

/** Con envío gratis, ¿lo manda la tienda por su cuenta? (no se cotiza). */
export const lineShipsOwn = (i: Pick<ShipLine, 'own_shipping' | 'free_shipping_by'>) => i.own_shipping === true || i.free_shipping_by === 'own';

/** Peso total en gramos de lo que SÍ se envía (piezas sin peso cuentan 0, igual que el backend). */
export function cartWeightGrams(cart: ShipLine[]): number {
  return cart.filter(lineShips).reduce((a, i) => a + Math.max(0, Math.round(Number(i.weight_grams) || 0)) * (Number(i.quantity) || 0), 0);
}

/** Lo que importa del carrito para el envío: boletos/accesos ("sin envío") no cuentan. */
export function cartShipping(cart: ShipLine[]): {
  requiresShipping: boolean;
  shippableSubtotal: number;
  /** Peso y mercancía con los que se cobra: sin los productos con envío gratis (salvo que todos lo sean). */
  weightGrams: number;
  rateSubtotal: number;
  /** Todo lo que se envía tiene envío gratis. */
  allFreeShipping: boolean;
  /** Todo lo manda la tienda por su cuenta: no se cotiza con paquetería. */
  ownShippingOnly: boolean;
} {
  const ships = cart.filter(lineShips);
  const paying = ships.filter((i) => !lineShipsFree(i));
  const allFreeShipping = ships.length > 0 && paying.length === 0;
  const viaCarrier = ships.filter((i) => !lineShipsOwn(i));
  const ownShippingOnly = ships.length > 0 && viaCarrier.length === 0;
  const rated = ownShippingOnly ? ships : allFreeShipping ? viaCarrier : paying;
  const sum = (lines: ShipLine[]) => lines.reduce((a, i) => a + (Number(i.price) || 0) * (Number(i.quantity) || 0), 0);
  return {
    requiresShipping: ships.length > 0,
    shippableSubtotal: sum(ships),
    weightGrams: cartWeightGrams(rated),
    rateSubtotal: sum(rated),
    allFreeShipping,
    ownShippingOnly,
  };
}

/** Opciones disponibles para este carrito y destino (vacío si el proyecto usa tarifa plana sin recoger en tienda). */
export function shippingOptionsFor(params: {
  config?: TotalsConfig | null;
  destination?: ShippingDestination;
  subtotal: number;
  weightGrams?: number;
  /** Modo paqueterías: opciones cotizadas por el servidor (POST /shipping/quote). */
  carrierOptions?: ShippingOption[];
  /** Mercancía que paga envío (elige la tarifa por monto). Por defecto = subtotal. */
  rateSubtotal?: number;
  allFreeShipping?: boolean;
  ownShippingOnly?: boolean;
}): ShippingOption[] {
  const { config } = params;
  if (!config || !usesShippingOptions(config)) return [];
  const country = params.destination?.country || '';
  const origin = config.origin_country || 'MX';
  const threshold = Number(config.free_shipping_threshold || 0);
  const free = threshold > 0 && params.subtotal >= threshold;
  const flatCost = free ? 0 : country === origin ? Number(config.shipping_local_cost || 0) : Number(config.shipping_intl_cost || 0);
  const options = listShippingOptions(
    config,
    { ...params.destination, country },
    { subtotal_cents: params.rateSubtotal ?? params.subtotal, free_basis_cents: params.subtotal, weight_grams: params.weightGrams ?? 0 },
    { cost_cents: flatCost, free },
    params.carrierOptions,
  );
  if (params.ownShippingOnly && effectiveShippingMode(config) === 'carriers') return ownShippingOptions(options, config, country);
  return params.allFreeShipping ? freeCheapestOption(options) : options;
}

/** La opción elegida, o la única disponible (como el backend); null si hay que elegir. */
export function resolveSelectedOption(options: ShippingOption[], id?: string | null): ShippingOption | null {
  if (id) return options.find((o) => o.id === id) ?? (options.length === 1 ? options[0]! : null);
  return options.length === 1 ? options[0]! : null;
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
  /** Destino completo (país, estado, CP): hace falta para zonas. */
  destination?: ShippingDestination;
  /** Opción de envío elegida (id de tarifa, 'flat' o 'pickup'). */
  shippingOptionId?: string | null;
  /** Modo paqueterías: opciones cotizadas por el servidor. */
  carrierOptions?: ShippingOption[];
  /** Opción ya resuelta por la pantalla (null = todavía no elige). Tiene prioridad sobre shippingOptionId. */
  selectedOption?: ShippingOption | null;
  weightGrams?: number;
  /** false para servicios digitales/presenciales: sin envío ni seguro. */
  isPhysical?: boolean;
  /** Subtotal de lo que se envía (sin boletos/accesos). Por defecto = subtotal. */
  shippableSubtotal?: number;
  /** false = nada del carrito se envía (solo boletos/accesos): sin envío ni seguro. */
  requiresShipping?: boolean;
  rateSubtotal?: number;
  /** Todo lo que se envía tiene envío gratis. */
  allFreeShipping?: boolean;
  ownShippingOnly?: boolean;
  insuranceOptIn?: boolean;
}): CheckoutTotals {
  const { subtotal, config } = params;
  // Sin nada que enviar se comporta igual que un negocio de servicios: ni envío ni seguro.
  const isPhysical = (params.isPhysical ?? true) && params.requiresShipping !== false;
  // La tienda no aplica cupones (los aplica el servidor), así que el envío gratis se evalúa con esto.
  const shippable = Math.min(params.shippableSubtotal ?? subtotal, subtotal);

  let shippingCost = 0;
  let shippingType: CheckoutTotals['shippingType'] = 'none';
  let shippingOption: ShippingOption | null = null;
  let shippingReady = isPhysical && !!(params.destination?.country || params.destinationCountry);

  if (isPhysical && config && usesShippingOptions(config)) {
    // Zonas / recoger en tienda: el costo sale de la opción elegida.
    const options = shippingOptionsFor({
      config,
      destination: { ...params.destination, country: params.destination?.country || params.destinationCountry || '' },
      subtotal: shippable,
      weightGrams: params.weightGrams,
      carrierOptions: params.carrierOptions,
      rateSubtotal: params.rateSubtotal,
      allFreeShipping: params.allFreeShipping,
      ownShippingOnly: params.ownShippingOnly,
    });
    shippingOption = params.selectedOption !== undefined ? params.selectedOption : resolveSelectedOption(options, params.shippingOptionId);
    shippingReady = !!shippingOption;
    if (shippingOption) {
      shippingCost = shippingOption.price_cents;
      shippingType = shippingOption.kind === 'pickup' ? 'pickup' : shippingOption.free ? 'free_shipping' : shippingOption.kind === 'flat' ? (shippingCost === 0 ? 'free_shipping' : 'local') : shippingOption.kind === 'carrier' ? 'carrier' : 'zone';
    }
  } else if (isPhysical && config) {
    const threshold = Number(config.free_shipping_threshold || 0);
    const origin = config.origin_country || 'MX';
    const destination = params.destination?.country || params.destinationCountry || '';

    if (params.allFreeShipping || (threshold > 0 && shippable >= threshold)) {
      shippingType = 'free_shipping';
    } else if (destination === origin) {
      shippingCost = Number(config.shipping_local_cost || 0);
      shippingType = 'local';
    } else {
      shippingCost = Number(config.shipping_intl_cost || 0);
      shippingType = 'international';
    }
  }

  // Recoger en tienda no lleva seguro de envío (no hay trayecto que asegurar).
  const insuranceCost = isPhysical && shippingOption?.kind !== 'pickup' ? calculateInsurance(shippable, config, !!params.insuranceOptIn) : 0;

  return { shippingCost, shippingType, insuranceCost, total: subtotal + shippingCost + insuranceCost, shippingOption, shippingReady };
}
