import React from 'react';
import { Clock, MessageCircle, Store, Truck } from 'lucide-react';
import type { useCheckout } from '../../hooks/useCheckout';
import type { ShippingSelection } from '../../hooks/useShippingSelection';
import type { ProjectConfig } from '../../interfaces/config.interface';

type Checkout = ReturnType<typeof useCheckout>;

const price = (cents: number, currency: string) =>
  cents === 0 ? 'Gratis' : `$${(cents / 100).toFixed(2)} ${currency.toUpperCase()}`;

const CHOICE = 'flex items-center gap-3 p-4 min-h-[56px] rounded-xl border-2 cursor-pointer transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-black';
const choice = (on: boolean) => `${CHOICE} ${on ? 'border-black bg-white' : 'border-transparent bg-gray-50'}`;

const Title: React.FC<{ id: string; icon: React.ReactNode; children: React.ReactNode }> = ({ id, icon, children }) => (
  <div className="flex items-center gap-2 pb-2 border-b mt-8">
    {icon}
    <h3 id={id} className="font-black text-lg uppercase tracking-tight">{children}</h3>
  </div>
);

/** ¿Envío o paso por él? Solo si el negocio ofrece recoger en tienda. */
export const DeliveryMethodPicker: React.FC<{ checkout: Checkout; sel: ShippingSelection; dbConfig: ProjectConfig }> = ({ checkout, sel, dbConfig }) => {
  if (!sel.offersPickup) return null;
  const { setDeliveryMethod, cartCurrency } = checkout;
  const pickup = dbConfig.pickup_config;
  return (
    <section className="space-y-4">
      <Title id="delivery-title" icon={<Store size={20} aria-hidden="true" />}>{sel.offersShipping ? '¿Cómo lo recibes?' : 'Recoge tu pedido'}</Title>
      {sel.offersShipping && (
        <div role="radiogroup" aria-labelledby="delivery-title" className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className={choice(!sel.wantsPickup)}>
            <input type="radio" name="delivery" className="accent-black w-4 h-4" checked={!sel.wantsPickup} onChange={() => setDeliveryMethod('ship')} />
            <Truck size={18} aria-hidden="true" /> <span className="font-bold text-sm">Envío a domicilio</span>
          </label>
          <label className={choice(sel.wantsPickup)}>
            <input type="radio" name="delivery" className="accent-black w-4 h-4" checked={sel.wantsPickup} onChange={() => setDeliveryMethod('pickup')} />
            <Store size={18} aria-hidden="true" /> <span className="font-bold text-sm">{sel.pickupOption?.label || 'Recoger en tienda'}</span>
            <span className="ml-auto text-sm font-bold">{price(sel.pickupOption?.price_cents ?? 0, cartCurrency)}</span>
          </label>
        </div>
      )}
      {sel.wantsPickup && pickup && (
        <div className="bg-gray-50 p-4 rounded-xl text-sm space-y-1">
          <p className="font-bold">{pickup.address}</p>
          {pickup.hours && <p className="flex items-center gap-2 text-gray-600"><Clock size={14} aria-hidden="true" /> {pickup.hours}</p>}
          {pickup.instructions && <p className="text-gray-600">{pickup.instructions}</p>}
        </div>
      )}
    </section>
  );
};

/** Tarifas de la zona del comprador (solo si el negocio cobra por zonas o por peso). */
export const DeliveryOptions: React.FC<{ checkout: Checkout; sel: ShippingSelection }> = ({ checkout, sel }) => {
  if (!sel.useOptions || !sel.needsAddress) return null;
  const { setShippingOptionId, cartCurrency, handleWhatsAppQuote } = checkout;
  return (
    <section className="space-y-4" aria-live="polite">
      <Title id="rates-title" icon={<Truck size={20} aria-hidden="true" />}>Costo de envío</Title>
      {!sel.postalOk ? (
        <p className="text-sm text-gray-500">Completa tu dirección para ver el costo de envío.</p>
      ) : sel.shipOptions.length === 0 ? (
        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded-r-xl space-y-2">
          <p className="text-sm font-bold text-amber-800">Todavía no enviamos a esa dirección.</p>
          <button type="button" onClick={handleWhatsAppQuote} className="bg-white text-amber-800 text-xs font-black px-4 min-h-[44px] rounded-lg border border-amber-200 flex items-center gap-2">
            <MessageCircle size={14} aria-hidden="true" /> Cotizar por WhatsApp
          </button>
        </div>
      ) : (
        <div role="radiogroup" aria-labelledby="rates-title" className="space-y-3">
          {sel.shipOptions.map((o) => (
            <label key={o.id} className={choice(sel.selected?.id === o.id)}>
              <input type="radio" name="shipping_option" className="accent-black w-4 h-4" checked={sel.selected?.id === o.id} onChange={() => setShippingOptionId(o.id)} />
              <span className="text-sm"><b>{o.label}</b>{o.eta_text && <span className="block text-gray-500">Llega en {o.eta_text}</span>}</span>
              <span className="ml-auto text-sm font-black">{price(o.price_cents, cartCurrency)}</span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
};
