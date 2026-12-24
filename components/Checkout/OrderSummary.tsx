import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { STORE_CONFIG } from '../../config';
import { ProductImage } from '../ProductImage';
import { money } from '../../utils/format';
import { cartShipping, lineShipsFree, computeCheckoutTotals, type TotalsConfig } from '../../utils/checkoutTotals';
import type { ShippingOption } from '../../utils/shippingZones';

interface Props {
  cart: any[];
  currency: string;
  dbConfig?: TotalsConfig | null;
  /** País de destino; sin él (paso 1) el envío se muestra como "se calcula después". */
  destinationCountry?: string;
  insuranceOptIn?: boolean;
  /** Envíos por zonas / recoger en tienda: opción elegida (null = aún no elige) y su peso. */
  shipping?: { useOptions: boolean; selected: ShippingOption | null; weightGrams: number; destination: { country?: string; state?: string; postal_code?: string } };
}

/**
 * Resumen del pedido. En escritorio va fijo a un lado; en móvil va arriba, plegado,
 * mostrando ya el total. Usa los MISMOS cálculos que el backend (envío gratis, seguro).
 */
export const OrderSummary: React.FC<Props> = ({ cart, currency, dbConfig, destinationCountry, insuranceOptIn, shipping }) => {
  const [open, setOpen] = useState(false);
  const subtotal = cart.reduce((a, i) => a + i.price * i.quantity, 0);
  const { requiresShipping, shippableSubtotal, rateSubtotal, allFreeShipping, ownShippingOnly } = cartShipping(cart);
  // Solo boletos/accesos: no hay fila de envío.
  const isPhysical = STORE_CONFIG.businessType === 'physical' && requiresShipping;
  const useOptions = !!shipping?.useOptions;
  const t = computeCheckoutTotals({
    subtotal, config: dbConfig, destinationCountry, isPhysical, insuranceOptIn, shippableSubtotal, requiresShipping, rateSubtotal, allFreeShipping, ownShippingOnly,
    ...(useOptions ? { destination: shipping!.destination, selectedOption: shipping!.selected, weightGrams: shipping!.weightGrams } : {}),
  });
  // Si todo lleva envío gratis ya se sabe que cuesta 0, aunque falte la dirección.
  const shippingKnown = isPhysical && (allFreeShipping || (useOptions ? t.shippingReady : !!destinationCountry));

  return (
    <aside className="lm-aside lm-panel" aria-label="Resumen del pedido">
      <button type="button" className="lm-sum-toggle" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span>Tu pedido <span className="lm-note lm-num">({cart.reduce((a, i) => a + i.quantity, 0)})</span></span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '.5rem' }}>
          <span className="lm-price lm-num">{money(shippingKnown ? t.total : subtotal, currency)}{isPhysical && !shippingKnown && <small className="lm-plus"> + envío</small>}</span>
          <ChevronDown className="lm-chev" size={18} aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
        </span>
      </button>

      <div className="lm-sum-body" data-open={open}>
        <ul className="lm-sum-items">
          {cart.map((item) => (
            <li key={`${item.uuid}-${item.selectedVariant?.uuid ?? 'base'}`} className="lm-sum-item">
              <div className="lm-frame lm-frame--contain"><ProductImage src={item.image} alt={item.name} /></div>
              <div>
                <b>{item.name}</b>
                <span>{[item.selectedVariant?.variant_name, `x${item.quantity}`, lineShipsFree(item) && 'Envío gratis'].filter(Boolean).join(' · ')}</span>
              </div>
              <span className="lm-num" style={{ color: 'var(--lm-ink)' }}>{money(item.price * item.quantity, currency)}</span>
            </li>
          ))}
        </ul>

        <dl className="lm-totals">
          <div className="lm-row"><dt className="lm-muted">Subtotal</dt><dd className="lm-num">{money(subtotal, currency)}</dd></div>
          {isPhysical && (
            <div className="lm-row">
              <dt className="lm-muted">{t.shippingOption ? t.shippingOption.label : 'Envío'}</dt>
              <dd className="lm-num">
                {!shippingKnown ? <span className="lm-muted">{useOptions ? 'Elige tu opción de envío' : 'Se calcula con tu dirección'}</span>
                  : t.shippingCost === 0 ? <span className="lm-ok">Gratis</span> : money(t.shippingCost, currency)}
              </dd>
            </div>
          )}
          {t.insuranceCost > 0 && (
            <div className="lm-row"><dt className="lm-muted">Seguro de envío</dt><dd className="lm-num">{money(t.insuranceCost, currency)}</dd></div>
          )}
          <div className="lm-row lm-row--total">
            <dt>Total</dt>
            <dd className="lm-num" style={{ color: 'var(--lm-gold-hi)' }}>{money(shippingKnown ? t.total : subtotal, currency)}{isPhysical && !shippingKnown && <small className="lm-plus"> + envío</small>}</dd>
          </div>
        </dl>
      </div>
    </aside>
  );
};
