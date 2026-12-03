import React from 'react';
import { ChevronDown, Package, Truck } from 'lucide-react';
import { STORE_CONFIG } from '../../config';
import type { ProjectConfig } from '../../interfaces/config.interface';
import type { useShippingSelection } from '../../hooks/useShippingSelection';
import { computeCheckoutTotals } from '../../utils/checkoutTotals';
import { money } from '../../utils/money';

interface OrderSummaryProps {
  cart: any[];
  currency: string;
  dbConfig?: ProjectConfig | null;
  /** País de destino; sin él el envío se muestra como "se calcula con tu dirección". */
  destinationCountry?: string;
  selection?: ReturnType<typeof useShippingSelection>;
  insuranceOptIn?: boolean;
  /** En móvil se muestra plegado (una barra con el total) para no empujar el formulario. */
  collapsibleOnMobile?: boolean;
}

/** Resumen del pedido con los MISMOS cálculos que cobra el backend. */
export const OrderSummary: React.FC<OrderSummaryProps> = ({ cart, currency, dbConfig, destinationCountry, selection, insuranceOptIn, collapsibleOnMobile }) => {
  const isPhysical = STORE_CONFIG.businessType === 'physical';
  const subtotal = cart.reduce((acc, i) => acc + i.price * i.quantity, 0);
  const useOptions = !!selection?.useOptions;
  const t = computeCheckoutTotals({
    subtotal, config: dbConfig, destinationCountry, isPhysical, insuranceOptIn,
    ...(useOptions ? { destination: selection!.destination, selectedOption: selection!.selected, weightGrams: selection!.weightGrams } : {}),
  });
  const shippingKnown = isPhysical && (useOptions ? t.shippingReady : !!destinationCountry);

  const itemCount = cart.reduce((acc, i) => acc + i.quantity, 0);
  const body = (
    <>
      <ul className="max-h-[40vh] space-y-3 overflow-y-auto pr-1">
        {cart.map((item: any) => (
          <li key={item.uuid + (item.selectedVariant?.uuid ?? '')} className="flex items-center gap-3">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[calc(var(--shop-radius)*0.6)] bg-(--shop-surface-2)">
              {item.image ? <img src={item.image} alt="" className="h-full w-full object-cover" /> : <Package size={20} className="m-auto mt-4 text-(--shop-muted)" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-sm font-semibold text-(--shop-text)">{item.name}</p>
              <p className="text-xs text-(--shop-muted)">
                {item.selectedVariant?.variant_name ? `${item.selectedVariant.variant_name} · ` : ''}Cantidad: {item.quantity}
              </p>
            </div>
            <p className="text-sm font-semibold tabular-nums text-(--shop-text)">{money(item.price * item.quantity, currency)}</p>
          </li>
        ))}
      </ul>

      <dl className="mt-5 space-y-2 border-t border-dashed border-(--shop-line) pt-4 text-sm">
        <div className="flex justify-between"><dt className="text-(--shop-muted)">Subtotal</dt><dd className="tabular-nums text-(--shop-text)">{money(subtotal, currency)}</dd></div>
        {isPhysical && (
          <div className="flex justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-(--shop-muted)"><Truck size={14} /> {t.shippingOption?.label || 'Envío'}</dt>
            <dd className="text-right tabular-nums text-(--shop-text)">
              {!shippingKnown
                ? <span className="text-(--shop-muted)">{useOptions ? 'Elige tu envío' : 'Con tu dirección'}</span>
                : t.shippingCost === 0 ? <span className="font-semibold text-(--shop-ok)">Gratis</span> : money(t.shippingCost, currency)}
            </dd>
          </div>
        )}
        {t.insuranceCost > 0 && (
          <div className="flex justify-between"><dt className="text-(--shop-muted)">Seguro de envío</dt><dd className="tabular-nums text-(--shop-text)">{money(t.insuranceCost, currency)}</dd></div>
        )}
        <div className="flex items-baseline justify-between border-t border-(--shop-line) pt-3">
          <dt className="font-bold text-(--shop-text)">Total</dt>
          <dd className="text-xl font-bold tabular-nums text-(--shop-text)">{money(t.total, currency)}</dd>
        </div>
      </dl>

      {isPhysical && STORE_CONFIG.text?.shippingNote && (
        <p className="mt-4 text-xs leading-relaxed text-(--shop-muted)">{STORE_CONFIG.text.shippingNote}</p>
      )}
    </>
  );

  const card = 'rounded-(--shop-radius) border border-(--shop-line) bg-(--shop-surface) text-left';
  const title = (
    <h3 className="flex items-center gap-2 text-base font-bold text-(--shop-text)">
      <Package size={18} className="text-(--shop-accent)" /> Tu pedido
    </h3>
  );

  return (
    <>
      {collapsibleOnMobile && (
        <details className={`group lg:hidden ${card}`}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2 text-sm font-semibold text-(--shop-text)">
              <Package size={18} className="text-(--shop-accent)" />
              Tu pedido <span className="font-normal text-(--shop-muted)">· {itemCount} {itemCount === 1 ? 'artículo' : 'artículos'}</span>
            </span>
            <span className="flex items-center gap-2 text-base font-bold tabular-nums text-(--shop-text)">
              {money(t.total, currency)}
              <ChevronDown size={16} className="text-(--shop-muted) transition-transform group-open:rotate-180" />
            </span>
          </summary>
          <div className="border-t border-(--shop-line) px-4 pb-4 pt-4">{body}</div>
        </details>
      )}
      <aside aria-label="Resumen del pedido" className={`${collapsibleOnMobile ? 'hidden lg:block' : ''} p-5 ${card}`}>
        <div className="mb-4">{title}</div>
        {body}
      </aside>
    </>
  );
};
