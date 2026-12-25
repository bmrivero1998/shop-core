import { useMemo } from 'react';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig } from '../interfaces/config.interface';
import type { useCheckout } from './useCheckout';
import { cartShipping, resolveSelectedOption, shippingOptionsFor } from '../utils/checkoutTotals';
import { normalizePostalCode } from '../utils/postalCode';
import { usesShippingOptions, type ShippingOption } from '../utils/shippingZones';

/**
 * Qué opciones de entrega ve el comprador y cuál está elegida. Es el único lugar
 * donde se decide: lo usan el paso de datos y el de pago, así que lo que se muestra
 * es lo que se manda al servidor (que recalcula el costo con el id de la opción).
 */
export function useShippingSelection(checkout: ReturnType<typeof useCheckout>, dbConfig?: ProjectConfig | null) {
  const { cart, customerData, selectedCountry, deliveryMethod, shippingOptionId } = checkout;
  const a = customerData.billing_address;
  const country = a.country || selectedCountry || '';

  return useMemo(() => {
    const info = cartShipping(cart);
    // Si nada se envía (servicios, boletos), no se piden datos de entrega.
    const ships = STORE_CONFIG.businessType === 'physical' && info.requiresShipping;
    const useOptions = ships && !!dbConfig && usesShippingOptions(dbConfig);
    const fulfillment = dbConfig?.fulfillment_mode ?? 'shipping';
    const offersPickup = useOptions && fulfillment !== 'shipping';
    const offersShipping = !useOptions || fulfillment !== 'pickup';
    const wantsPickup = offersPickup && (fulfillment === 'pickup' || deliveryMethod === 'pickup');
    const postal = normalizePostalCode(country, a.postal_code);
    const destination = { country, state: a.state, postal_code: a.postal_code };

    const all: ShippingOption[] = useOptions
      ? shippingOptionsFor({
          config: dbConfig,
          destination,
          subtotal: info.shippableSubtotal,
          rateSubtotal: info.rateSubtotal,
          allFreeShipping: info.allFreeShipping,
          ownShippingOnly: info.ownShippingOnly,
          weightGrams: info.weightGrams,
        })
      : [];
    const pickupOption = all.find((o) => o.kind === 'pickup') ?? null;
    const shipOptions = postal.ok ? all.filter((o) => o.kind !== 'pickup') : [];
    const selected = !useOptions ? null : wantsPickup ? pickupOption : resolveSelectedOption(shipOptions, shippingOptionId);

    return {
      country, ships, useOptions, offersPickup, offersShipping, wantsPickup,
      needsAddress: ships && !wantsPickup,
      postalOk: postal.ok, postalError: postal.ok ? '' : postal.error,
      shipOptions, pickupOption, selected, destination,
    };
  }, [dbConfig, deliveryMethod, shippingOptionId, cart, country, a.state, a.postal_code]);
}

export type ShippingSelection = ReturnType<typeof useShippingSelection>;
