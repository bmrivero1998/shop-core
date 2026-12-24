import { useCallback, useEffect, useRef, useState } from 'react';
import { checkoutLine } from '../utils/bundle';
import axios from 'axios';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig } from '../interfaces/config.interface';
import type { useCheckout } from './useCheckout';
import { normalizePostalCode } from '../utils/postalCode';
import type { ShippingOption } from '../utils/shippingZones';
import { cartShipping } from '../utils/checkoutTotals';

export interface CarrierQuotes {
  /** El negocio cotiza con paqueterías y el comprador eligió envío a domicilio. */
  enabled: boolean;
  status: 'idle' | 'loading' | 'ready' | 'error';
  options: ShippingOption[];
  /** Token firmado del servidor: ata precio, CP y carrito. Se manda al crear el pago. */
  token: string;
  error: string;
  retry: () => void;
}

const IDLE: Omit<CarrierQuotes, 'enabled' | 'retry'> = { status: 'idle', options: [], token: '', error: '' };

/**
 * Cotiza el envío con la paquetería del negocio (POST /v1/shipping/quote) cuando el comprador ya
 * escribió un CP válido, estado y ciudad. Se vuelve a cotizar solo si cambia el destino o el carrito.
 * UNA sola instancia por checkout (la crea CheckoutPage): cada cotización llama a Envia y la API
 * limita las peticiones por IP.
 */
export function useCarrierQuotes(checkout: ReturnType<typeof useCheckout>, dbConfig?: ProjectConfig | null): CarrierQuotes {
  const { cart, customerData, selectedCountry, deliveryMethod } = checkout;
  const a = customerData.billing_address;
  const country = a.country || selectedCountry || '';
  const fulfillment = dbConfig?.fulfillment_mode ?? 'shipping';
  const wantsPickup = fulfillment === 'pickup' || (fulfillment === 'both' && deliveryMethod === 'pickup');
  // Solo se cotiza si hay algo que enviar (un carrito de solo boletos/accesos no pasa por paquetería).
  // Tampoco si todo lo manda la tienda por su cuenta.
  const shipping = cartShipping(cart);
  const enabled = STORE_CONFIG.businessType === 'physical' && shipping.requiresShipping && !shipping.ownShippingOnly && dbConfig?.shipping_mode === 'carriers' && !wantsPickup;
  const postal = normalizePostalCode(country, a.postal_code);

  const [state, setState] = useState<Omit<CarrierQuotes, 'enabled' | 'retry'>>(IDLE);
  const [nonce, setNonce] = useState(0);
  const retry = useCallback(() => setNonce((n) => n + 1), []);
  const seq = useRef(0);

  const ready = enabled && postal.ok && !!a.state.trim() && !!a.city.trim() && cart.length > 0;
  const itemsKey = cart.map((i) => `${i.uuid}|${i.selectedVariant?.uuid ?? ''}|${i.quantity}`).join(';');
  const key = ready ? `${country}|${a.state}|${a.city}|${postal.ok ? postal.value : ''}|${itemsKey}|${nonce}` : '';

  useEffect(() => {
    const mine = ++seq.current;
    if (!key) { setState(IDLE); return; }
    setState({ status: 'loading', options: [], token: '', error: '' });
    const ctrl = new AbortController();
    // Pequeña espera para no cotizar en cada tecla.
    const timer = setTimeout(async () => {
      try {
        const { data } = await axios.post(
          `${STORE_CONFIG.API_URL}/shipping/quote`,
          {
            project_uuid: STORE_CONFIG.PROJECT_UUID,
            // Todo el carrito: el servidor descarta lo que no se envía y la cotización queda atada a ESTE pedido.
            items: cart.map(checkoutLine),
            destination: { country, state: a.state, city: a.city, postal_code: a.postal_code },
          },
          { signal: ctrl.signal, timeout: 20000 },
        );
        if (mine !== seq.current) return;
        const d = data?.data;
        setState({ status: 'ready', options: Array.isArray(d?.options) ? d.options : [], token: d?.quote_token || '', error: '' });
      } catch (e: any) {
        if (mine !== seq.current || axios.isCancel(e)) return;
        setState({ status: 'error', options: [], token: '', error: e?.response?.data?.error || 'No pudimos cotizar el envío. Intenta de nuevo.' });
      }
    }, 650);
    return () => { clearTimeout(timer); ctrl.abort(); };
    // `key` resume todas las entradas relevantes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { enabled, ...state, retry };
}
