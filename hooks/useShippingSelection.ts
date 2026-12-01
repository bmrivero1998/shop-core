import { useMemo } from 'react';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig } from '../interfaces/config.interface';
import type { useCheckout } from './useCheckout';
import { cartWeightGrams, resolveSelectedOption, shippingOptionsFor } from '../utils/checkoutTotals';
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
  const { cart, cartTotal, customerData, selectedCountry, deliveryMethod, shippingOptionId } = checkout;
  const isPhysical = STORE_CONFIG.businessType === 'physical';
  const a = customerData.billing_address;
  const country = a.country || selectedCountry || '';

  return useMemo(() => {
    const useOptions = isPhysical && !!dbConfig && usesShippingOptions(dbConfig);
    const fulfillment = dbConfig?.fulfillment_mode ?? 'shipping';
    const offersPickup = useOptions && fulfillment !== 'shipping';
    const offersShipping = !useOptions || fulfillment !== 'pickup';
    const wantsPickup = offersPickup && (fulfillment === 'pickup' || deliveryMethod === 'pickup');
    const needsAddress = isPhysical && !wantsPickup;
    const postal = normalizePostalCode(country, a.postal_code);

    const weightGrams = cartWeightGrams(cart);
    const all: ShippingOption[] = useOptions
      ? shippingOptionsFor({ config: dbConfig, destination: { country, state: a.state, postal_code: a.postal_code }, subtotal: cartTotal, weightGrams, carrierOptions: quotes?.options })
      : [];
    const pickupOption = all.find((o) => o.kind === 'pickup') ?? null;
    // A domicilio solo se cotiza con un CP de formato válido (el backend lo exige igual).
    const shipOptions = postal.ok ? all.filter((o) => o.kind !== 'pickup') : [];
    const selected = !useOptions ? null : wantsPickup ? pickupOption : resolveSelectedOption(shipOptions, shippingOptionId);

    return {
      useOptions, fulfillment, offersPickup, offersShipping, wantsPickup, needsAddress,
      postalOk: postal.ok, postalError: postal.ok ? '' : postal.error,
      shipOptions, pickupOption, selected, weightGrams, destination: { country, state: a.state, postal_code: a.postal_code },
    };
  }, [isPhysical, dbConfig, deliveryMethod, shippingOptionId, cart, cartTotal, country, a.state, a.postal_code, quotes?.options]);
}
