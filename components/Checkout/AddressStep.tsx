import React, { useState } from 'react';
import { STORE_CONFIG } from '../../config';
import {
  MapPin, User, Mail, Phone, AlertTriangle, ArrowRight, MessageCircle, Loader2, FileText, ChevronDown,
  Truck, Store as StoreIcon, Clock, RotateCw, ShieldCheck,
} from 'lucide-react';
import type { useCheckout } from '../../hooks/useCheckout';
import type { useShippingSelection } from '../../hooks/useShippingSelection';
import type { CarrierQuotes } from '../../hooks/useCarrierQuotes';
import type { ProjectConfig } from '../../interfaces/config.interface';
import { insurancePercent, isInsuranceOffered } from '../../utils/checkoutTotals';
import { money } from '../../utils/money';

interface Props {
  checkout: ReturnType<typeof useCheckout>;
  dbConfig?: ProjectConfig | null;
  quotes?: CarrierQuotes;
  selection: ReturnType<typeof useShippingSelection>;
}

const field =
  'w-full rounded-(--shop-radius) border border-(--shop-line) bg-(--shop-surface) px-3.5 py-3 text-(--shop-text) ' +
  'placeholder:text-(--shop-muted) transition focus:border-(--shop-accent) focus:outline-none focus:ring-2 focus:ring-(--shop-accent)/30';
const label = 'block text-xs font-semibold text-(--shop-muted) mb-1.5';
const sectionTitle = 'flex items-center gap-2 text-base font-bold text-(--shop-text)';

export const AddressStep: React.FC<Props> = ({ checkout, dbConfig, quotes, selection: sel }) => {
  const {
    customerData, updateCustomerData, updateBillingAddressField, handlePostalCodeChange, handleColoniaSelect,
    colonias, isLoadingColonias, isShippingAvailable, setStep, handleWhatsAppQuote, cartCurrency,
    deliveryMethod, setDeliveryMethod, shippingOptionId, setShippingOptionId, insuranceOptIn, setInsuranceOptIn,
  } = checkout;

  const [errors, setErrors] = useState<string[]>([]);
  const isPhysical = STORE_CONFIG.businessType === 'physical';
  const a = customerData.billing_address;
  const currency = dbConfig?.base_currency || cartCurrency;
  // La dirección se va revelando: primero el CP; con él se llenan estado,
  // ciudad y colonias. Si el CP no existe en el catálogo, se captura a mano.
  const located = colonias.length > 0;
  const manualAddress = !located && !isLoadingColonias && (a.postal_code.trim().length >= 5 || !!a.state || !!a.city);
  const offersInsurance = isPhysical && isInsuranceOffered(dbConfig) && !sel.wantsPickup;

  const validateAndContinue = (e: React.FormEvent) => {
    e.preventDefault();
    const list: string[] = [];
    if (!customerData.name.trim()) list.push('Escribe tu nombre completo.');
    if (!customerData.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerData.email)) list.push('Escribe un correo válido.');
    if (customerData.phone.replace(/\D/g, '').length < 10) list.push('El teléfono debe tener 10 dígitos.');

    if (sel.needsAddress) {
      if (!a.postal_code) list.push('Escribe tu código postal.');
      else if (!sel.postalOk) list.push(sel.postalError);
      if (!a.neighborhood) list.push('Elige tu colonia.');
      if (!a.street) list.push('Escribe tu calle.');
      if (!a.number_ext) list.push('Escribe tu número exterior.');
      if (!isShippingAvailable) list.push('Tu código postal requiere cotización manual.');
    }
    if (isPhysical && sel.useOptions && !sel.selected && (sel.wantsPickup || sel.postalOk)) {
      list.push(
        quotes?.enabled && quotes.status === 'loading'
          ? 'Espera un momento: estamos cotizando tu envío.'
          : 'Elige cómo quieres recibir tu pedido.',
      );
    }

    setErrors(list);
    if (list.length === 0) setStep('payment');
  };

  return (
    <form onSubmit={validateAndContinue} noValidate className="space-y-8 text-left animate-[shop-fade-in-up_0.4s_ease-out]">
      {/* Contacto */}
      <section className="space-y-4">
        <h3 className={sectionTitle}><User size={18} className="text-(--shop-accent)" /> Tus datos</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="ck-name" className={label}>Nombre completo</label>
            <input id="ck-name" autoComplete="name" className={field} value={customerData.name}
              onChange={(e) => updateCustomerData('name', e.target.value)} />
          </div>
          <div>
            <label htmlFor="ck-phone" className={label}>Teléfono (WhatsApp)</label>
            <div className="relative">
              <Phone size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-(--shop-muted)" />
              <input id="ck-phone" type="tel" inputMode="numeric" autoComplete="tel-national" className={`${field} pl-10`}
                placeholder="10 dígitos" value={customerData.phone}
                onChange={(e) => updateCustomerData('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} />
            </div>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="ck-email" className={label}>Correo electrónico</label>
            <div className="relative">
              <Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-(--shop-muted)" />
              <input id="ck-email" type="email" autoComplete="email" className={`${field} pl-10`}
                value={customerData.email} onChange={(e) => updateCustomerData('email', e.target.value)} />
            </div>
            <p className="mt-1.5 text-xs text-(--shop-muted)">Ahí te llega la confirmación y el número de guía.</p>
          </div>
        </div>
      </section>

      {/* Envío a domicilio o recoger */}
      {isPhysical && sel.useOptions && sel.offersPickup && sel.offersShipping && (
        <section className="space-y-3">
          <h3 className={sectionTitle}><Truck size={18} className="text-(--shop-accent)" /> ¿Cómo lo recibes?</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {([
              { id: 'ship', icon: <Truck size={18} />, title: 'Envío a domicilio', hint: 'Te lo mandamos por paquetería.' },
              { id: 'pickup', icon: <StoreIcon size={18} />, title: sel.pickupOption?.label || 'Recoger en tienda', hint: sel.pickupOption && sel.pickupOption.price_cents > 0 ? money(sel.pickupOption.price_cents, currency) : 'Sin costo' },
            ] as const).map((o) => (
              <label key={o.id} className={`flex cursor-pointer items-start gap-3 rounded-(--shop-radius) border p-4 transition ${deliveryMethod === o.id ? 'border-(--shop-accent) bg-(--shop-accent)/10' : 'border-(--shop-line) bg-(--shop-surface) hover:border-(--shop-muted)'}`}>
                <input type="radio" name="delivery" className="mt-1 accent-(--shop-accent)" checked={deliveryMethod === o.id}
                  onChange={() => setDeliveryMethod(o.id)} />
                <span>
                  <span className="flex items-center gap-2 font-semibold text-(--shop-text)">{o.icon} {o.title}</span>
                  <span className="text-sm text-(--shop-muted)">{o.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </section>
      )}

      {sel.wantsPickup && dbConfig?.pickup_config && (
        <section className="rounded-(--shop-radius) border border-(--shop-line) bg-(--shop-surface) p-4 space-y-1.5">
          <p className="flex items-center gap-2 font-semibold text-(--shop-text)"><StoreIcon size={16} /> {dbConfig.pickup_config.address}</p>
          {dbConfig.pickup_config.hours && <p className="flex items-center gap-2 text-sm text-(--shop-muted)"><Clock size={14} /> {dbConfig.pickup_config.hours}</p>}
          {dbConfig.pickup_config.instructions && <p className="text-sm text-(--shop-muted)">{dbConfig.pickup_config.instructions}</p>}
        </section>
      )}

      {/* Dirección */}
      {sel.needsAddress && (
        <section className="space-y-4">
          <h3 className={sectionTitle}><MapPin size={18} className="text-(--shop-accent)" /> Dirección de entrega</h3>
          <p className="-mt-2 text-sm text-(--shop-muted)">Escribe tu código postal y se llenan solos el estado, la ciudad y las colonias.</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="ck-cp" className={label}>Código postal</label>
              <div className="relative">
                <input id="ck-cp" inputMode="numeric" autoComplete="postal-code" maxLength={10}
                  className={`${field} font-mono tracking-widest ${a.postal_code.length >= 4 && !isShippingAvailable ? 'border-(--shop-danger)' : ''}`}
                  value={a.postal_code} onChange={(e) => handlePostalCodeChange(e.target.value)} />
                {isLoadingColonias && <Loader2 size={18} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-(--shop-muted)" />}
              </div>
            </div>
            {/* Con CP encontrado: estado y ciudad se muestran como texto (no hay nada que escribir). */}
            {located && (
              <div className="flex items-end">
                <p className="flex w-full items-center gap-2 rounded-(--shop-radius) bg-(--shop-accent)/8 px-4 py-3 text-sm text-(--shop-text)">
                  <MapPin size={16} className="shrink-0 text-(--shop-accent)" />
                  <span className="truncate">{a.city}{a.state && a.state !== a.city ? `, ${a.state}` : ''}</span>
                </p>
              </div>
            )}
            {located && (
              <div className="md:col-span-2">
                <label htmlFor="ck-col" className={label}>Colonia</label>
                <div className="relative">
                  <select id="ck-col" className={`${field} appearance-none pr-10`} value={a.neighborhood}
                    onChange={(e) => {
                      const c = colonias.find((x) => x.placeName === e.target.value);
                      if (c) handleColoniaSelect(c);
                    }}>
                    <option value="">Elige tu colonia</option>
                    {colonias.map((c) => <option key={c.placeName} value={c.placeName}>{c.placeName}</option>)}
                  </select>
                  <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-(--shop-muted)" />
                </div>
              </div>
            )}
            {/* CP no encontrado: se captura a mano. */}
            {manualAddress && (
              <>
                <div>
                  <label htmlFor="ck-state" className={label}>Estado</label>
                  <input id="ck-state" autoComplete="address-level1" className={field} value={a.state}
                    onChange={(e) => updateBillingAddressField('state', e.target.value)} />
                </div>
                <div>
                  <label htmlFor="ck-city" className={label}>Ciudad o municipio</label>
                  <input id="ck-city" autoComplete="address-level2" className={field} value={a.city}
                    onChange={(e) => updateBillingAddressField('city', e.target.value)} />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="ck-col" className={label}>Colonia</label>
                  <input id="ck-col" className={field} value={a.neighborhood}
                    onChange={(e) => updateBillingAddressField('neighborhood', e.target.value)} />
                </div>
              </>
            )}
            {(located || manualAddress) && <div className="md:col-span-2 grid grid-cols-6 gap-3">
              <div className="col-span-6 sm:col-span-4">
                <label htmlFor="ck-street" className={label}>Calle</label>
                <input id="ck-street" autoComplete="address-line1" className={field} value={a.street}
                  onChange={(e) => updateBillingAddressField('street', e.target.value)} />
              </div>
              <div className="col-span-3 sm:col-span-1">
                <label htmlFor="ck-ext" className={label}>No. ext.</label>
                <input id="ck-ext" className={field} value={a.number_ext}
                  onChange={(e) => updateBillingAddressField('number_ext', e.target.value)} />
              </div>
              <div className="col-span-3 sm:col-span-1">
                <label htmlFor="ck-int" className={label}>Int.</label>
                <input id="ck-int" className={field} value={a.number_int}
                  onChange={(e) => updateBillingAddressField('number_int', e.target.value)} />
              </div>
            </div>}
            {(located || manualAddress) && <div className="md:col-span-2">
              <label htmlFor="ck-ref" className={label}>Referencias <span className="font-normal">(opcional)</span></label>
              <input id="ck-ref" className={field} placeholder="Entre calles, color de la fachada…" value={a.references || ''}
                onChange={(e) => updateBillingAddressField('references', e.target.value)} />
            </div>}
          </div>

          {a.postal_code.length >= 4 && !isShippingAvailable && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-(--shop-radius) border border-(--shop-danger)/40 bg-(--shop-danger)/10 p-4 text-sm text-(--shop-text)">
              <span className="flex items-center gap-2"><AlertTriangle size={16} /> No hacemos envíos automáticos a ese código postal.</span>
              <button type="button" onClick={handleWhatsAppQuote} className="inline-flex items-center gap-2 font-semibold text-(--shop-accent) hover:underline">
                <MessageCircle size={16} /> Cotizar por WhatsApp
              </button>
            </div>
          )}
        </section>
      )}

      {/* Opciones de envío */}
      {sel.needsAddress && sel.useOptions && sel.offersShipping && (
        <section className="space-y-3">
          <h3 className={sectionTitle}><Truck size={18} className="text-(--shop-accent)" /> Envío</h3>
          {!a.postal_code ? (
            <p className="text-sm text-(--shop-muted)">Escribe tu código postal para ver las opciones de envío.</p>
          ) : !sel.postalOk ? (
            <p className="text-sm text-(--shop-muted)" role="status">{sel.postalError}</p>
          ) : quotes?.enabled && quotes.status === 'loading' ? (
            <p className="flex items-center gap-2 text-sm text-(--shop-muted)" role="status"><Loader2 size={16} className="animate-spin" /> Cotizando con las paqueterías…</p>
          ) : quotes?.enabled && quotes.status === 'error' ? (
            <div className="rounded-(--shop-radius) border border-(--shop-danger)/40 bg-(--shop-danger)/10 p-4 text-sm text-(--shop-text)" role="alert">
              <p>{quotes.error}</p>
              <button type="button" onClick={quotes.retry} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-(--shop-accent) hover:underline">
                <RotateCw size={14} /> Reintentar
              </button>
            </div>
          ) : sel.shipOptions.length === 0 ? (
            <div className="rounded-(--shop-radius) border border-(--shop-line) bg-(--shop-surface) p-4 text-sm text-(--shop-text)">
              <p>No hay opciones de envío automáticas para tu código postal.</p>
              <button type="button" onClick={handleWhatsAppQuote} className="mt-2 inline-flex items-center gap-1.5 font-semibold text-(--shop-accent) hover:underline">
                <MessageCircle size={14} /> Cotizar por WhatsApp
              </button>
            </div>
          ) : (
            <div className="space-y-2" role="radiogroup" aria-label="Opciones de envío">
              {sel.shipOptions.map((o) => {
                const checked = sel.selected?.id === o.id || (!shippingOptionId && sel.selected?.id === o.id);
                return (
                  <label key={o.id} className={`flex cursor-pointer items-center justify-between gap-4 rounded-(--shop-radius) border p-4 transition ${checked ? 'border-(--shop-accent) bg-(--shop-accent)/10' : 'border-(--shop-line) bg-(--shop-surface) hover:border-(--shop-muted)'}`}>
                    <span className="flex items-center gap-3">
                      <input type="radio" name="shipping_option" className="accent-(--shop-accent)" checked={checked}
                        onChange={() => setShippingOptionId(o.id)} />
                      <span>
                        <span className="block font-semibold text-(--shop-text)">{o.label}</span>
                        {o.eta_text && <span className="block text-sm text-(--shop-muted)">{o.eta_text}</span>}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums text-(--shop-text)">{o.price_cents === 0 || o.free ? 'Gratis' : money(o.price_cents, currency)}</span>
                  </label>
                );
              })}
            </div>
          )}
        </section>
      )}

      {offersInsurance && (
        <label className="flex cursor-pointer items-start gap-3 rounded-(--shop-radius) border border-(--shop-line) bg-(--shop-surface) p-4">
          <input type="checkbox" className="mt-1 accent-(--shop-accent)" checked={insuranceOptIn} onChange={(e) => setInsuranceOptIn(e.target.checked)} />
          <span>
            <span className="flex items-center gap-2 font-semibold text-(--shop-text)"><ShieldCheck size={16} /> Asegurar mi envío</span>
            <span className="text-sm text-(--shop-muted)">Cubre robo o daño en el trayecto. Cuesta el {insurancePercent(dbConfig)}% del valor de tus productos.</span>
          </span>
        </label>
      )}

      {/* Facturación */}
      <section className="space-y-2">
        <label htmlFor="ck-rfc" className={label}><FileText size={12} className="mr-1 inline" /> RFC <span className="font-normal">(opcional, para factura)</span></label>
        <input id="ck-rfc" className={`${field} font-mono uppercase`} value={customerData.tax_id || ''}
          onChange={(e) => updateCustomerData('tax_id', e.target.value.toUpperCase())} />
        <p className="text-xs text-(--shop-muted)">La factura se solicita por WhatsApp al terminar tu compra.</p>
      </section>

      {errors.length > 0 && (
        <div className="rounded-(--shop-radius) border border-(--shop-danger)/40 bg-(--shop-danger)/10 p-4" role="alert">
          <p className="mb-2 flex items-center gap-2 text-sm font-semibold text-(--shop-text)"><AlertTriangle size={16} /> Revisa estos datos:</p>
          <ul className="list-inside list-disc space-y-1 text-sm text-(--shop-text)">
            {errors.map((err) => <li key={err}>{err}</li>)}
          </ul>
        </div>
      )}

      <button type="submit" disabled={sel.needsAddress && !isShippingAvailable}
        className="flex w-full items-center justify-center gap-2 rounded-(--shop-radius) bg-(--shop-accent) px-6 py-4 font-bold text-(--shop-on-accent) transition hover:brightness-110 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50">
        Continuar al pago <ArrowRight size={18} />
      </button>
    </form>
  );
};
