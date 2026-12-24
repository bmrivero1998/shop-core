import React from 'react';
import { Loader2, MapPin, Pencil, User } from 'lucide-react';
import { useCart } from '../../CartContext';
import { STORE_CONFIG } from '../../config';
import type { ProjectConfig } from '../../interfaces/config.interface';
import { cartShipping, computeCheckoutTotals } from '../../utils/checkoutTotals';
import type { ShippingOption } from '../../utils/shippingZones';
import { StripeForm } from './StripeForm';

interface PaymentStepProps {
  provider: 'stripe' | 'paypal' | 'mercadopago';
  paymentData: any;
  customerData: any;
  dbConfig: ProjectConfig;
  /** El cliente marcó el seguro de envío en el paso anterior. */
  insuranceOptIn?: boolean;
  /** Envío elegido en el paso anterior (zonas / recoger / paquetería). Sin él, tarifa plana. */
  shipping?: {
    useOptions: boolean;
    selected: ShippingOption | null;
    weightGrams: number;
    destination: { country?: string; state?: string; postal_code?: string };
    asksAddress: boolean;
  };
  onEdit?: () => void;
}

/** Último paso: confirma a dónde va el pedido y cobra. El desglose de montos vive en el resumen lateral. */
export const PaymentStep: React.FC<PaymentStepProps> = ({ provider, paymentData, customerData, dbConfig, insuranceOptIn = false, shipping, onEdit }) => {
  const { cart, cartCurrency } = useCart();
  const a = customerData.billing_address || {};

  if (!paymentData) {
    return (
      <div className="lm-panel" role="status" style={{ display: 'grid', placeItems: 'center', gap: '.75rem', padding: '3rem 1rem' }}>
        <Loader2 className="animate-spin" size={28} aria-hidden="true" style={{ color: 'var(--lm-gold)' }} />
        <span className="lm-muted">Preparando tu pago seguro…</span>
      </div>
    );
  }

  // Mismo total que cobra el backend (envío elegido, envío gratis, seguro opcional, boletos sin envío).
  const subtotal = cart.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const { requiresShipping, shippableSubtotal, rateSubtotal, allFreeShipping, ownShippingOnly } = cartShipping(cart);
  const { total } = computeCheckoutTotals({
    subtotal,
    config: dbConfig,
    destinationCountry: a.country || 'MX',
    isPhysical: STORE_CONFIG.businessType === 'physical',
    shippableSubtotal,
    requiresShipping,
    rateSubtotal,
    allFreeShipping,
    ownShippingOnly,
    insuranceOptIn,
    ...(shipping?.useOptions ? { destination: shipping.destination, selectedOption: shipping.selected, weightGrams: shipping.weightGrams } : {}),
  });
  const showAddress = shipping ? shipping.asksAddress : STORE_CONFIG.businessType === 'physical';

  return (
    <div>
      <section className="lm-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 className="lm-h2">Confirma tus datos</h2>
          {onEdit && <button type="button" className="lm-link" onClick={onEdit}><Pencil size={13} aria-hidden="true" /> Editar</button>}
        </div>
        <div style={{ display: 'grid', gap: '.9rem', marginTop: '.75rem', color: 'var(--lm-parchment)', fontSize: '.92rem' }}>
          <div style={{ display: 'flex', gap: '.7rem' }}>
            <User size={16} aria-hidden="true" style={{ marginTop: 3, flex: 'none', color: 'var(--lm-gold)' }} />
            <div><b style={{ color: 'var(--lm-ink)' }}>{customerData.name}</b><br />{customerData.email} · {customerData.phone}</div>
          </div>
          {showAddress && (
            <div style={{ display: 'flex', gap: '.7rem' }}>
              <MapPin size={16} aria-hidden="true" style={{ marginTop: 3, flex: 'none', color: 'var(--lm-gold)' }} />
              <div>
                {a.street} {a.number_ext}{a.number_int ? ` Int. ${a.number_int}` : ''}<br />
                {a.neighborhood}, {a.postal_code}<br />
                {a.city}, {a.state}
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="lm-panel">
        <h2 className="lm-h2" style={{ marginBottom: '1rem' }}>Pago</h2>
        {provider === 'stripe' && paymentData?.clientSecret ? (
          <StripeForm clientSecret={paymentData.clientSecret} customerData={customerData} finalTotal={total} cartCurrency={cartCurrency} />
        ) : (
          <div className="lm-alert lm-alert--error" role="alert">Esta tienda cobra solo con tarjeta por ahora. Intenta de nuevo en un momento.</div>
        )}
      </section>
    </div>
  );
};
