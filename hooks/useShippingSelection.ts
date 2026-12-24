import { useMemo } from 'react';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig } from '../interfaces/config.interface';
import type { useCheckout } from './useCheckout';
import { cartShipping, resolveSelectedOption, shippingOptionsFor } from '../utils/checkoutTotals';
import { normalizePostalCode } from '../utils/postalCode';
import type { CarrierQuotes } from './useCarrierQuotes';
import { usesShippingOptions, type ShippingOption } from '../utils/shippingZones';

/**
 * Qué opciones de entrega ve el comprador y cuál está elegida. Es el ÚNICO
 * lugar donde se decide: lo usan el paso de datos, el resumen y el pago, así
 * que lo que se muestra es exactamente lo que se manda al backend (que de todos
 * modos recalcula el costo con el id de la opción).
 */
export function useShippingSelection(checkout: ReturnType<typeof useCheckout>, dbConfig?: ProjectConfig | null, quotes?: CarrierQuotes) {
  const { cart, customerData, selectedCountry, deliveryMethod, shippingOptionId } = checkout;
  const isPhysical = STORE_CONFIG.businessType === 'physical';
  const a = customerData.billing_address;
  const country = a.country || selectedCountry || '';

  return useMemo(() => {
    // Un carrito de solo boletos/accesos se comporta como un negocio de servicios: sin envío.
    const shipping = cartShipping(cart);
    const ships = isPhysical && shipping.requiresShipping;
    const useOptions = ships && !!dbConfig && usesShippingOptions(dbConfig);
    const fulfillment = dbConfig?.fulfillment_mode ?? 'shipping';
    const offersPickup = useOptions && fulfillment !== 'shipping';
    const offersShipping = !useOptions || fulfillment !== 'pickup';
    const wantsPickup = offersPickup && (fulfillment === 'pickup' || deliveryMethod === 'pickup');
    const needsAddress = ships && !wantsPickup;
    // Aunque nada se envíe, el pedido lleva dirección de facturación (solo se omite al recoger en tienda).
    const asksAddress = needsAddress || (isPhysical && !ships);
    const postal = normalizePostalCode(country, a.postal_code);

    const { weightGrams, shippableSubtotal, rateSubtotal, allFreeShipping, ownShippingOnly } = shipping;
    const all: ShippingOption[] = useOptions
      ? shippingOptionsFor({ config: dbConfig, destination: { country, state: a.state, postal_code: a.postal_code }, subtotal: shippableSubtotal, rateSubtotal, allFreeShipping, ownShippingOnly, weightGrams, carrierOptions: quotes?.options })
      : [];
    const pickupOption = all.find((o) => o.kind === 'pickup') ?? null;
    // A domicilio solo se cotiza con un CP de formato válido (el backend lo exige igual).
    const shipOptions = postal.ok ? all.filter((o) => o.kind !== 'pickup') : [];
    const selected = !useOptions ? null : wantsPickup ? pickupOption : resolveSelectedOption(shipOptions, shippingOptionId);

    return {
      ships, ownShippingOnly, shippableSubtotal, useOptions, fulfillment, offersPickup, offersShipping, wantsPickup, needsAddress, asksAddress,
      postalOk: postal.ok, postalError: postal.ok ? '' : postal.error,
      shipOptions, pickupOption, selected, weightGrams, destination: { country, state: a.state, postal_code: a.postal_code },
    };
  }, [isPhysical, dbConfig, deliveryMethod, shippingOptionId, cart, country, a.state, a.postal_code, quotes?.options]);
}
