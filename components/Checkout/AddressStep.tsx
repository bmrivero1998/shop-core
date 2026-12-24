import React, { useRef, useState } from 'react';
import { ArrowRight, Loader2, ShieldCheck, AlertTriangle, MessageCircle, Truck, Store as StoreIcon, Clock } from 'lucide-react';
import { STORE_CONFIG } from '../../config';
import type { useCheckout } from '../../hooks/useCheckout';
import type { ProjectConfig } from '../../interfaces/config.interface';
import { calculateInsurance, insurancePercent, isInsuranceOffered } from '../../utils/checkoutTotals';
import { money } from '../../utils/format';
import { useShippingSelection } from '../../hooks/useShippingSelection';
import type { CarrierQuotes } from '../../hooks/useCarrierQuotes';

interface Props {
  checkout: ReturnType<typeof useCheckout>;
  /** Configuración del proyecto (para ofrecer el seguro de envío opcional). */
  dbConfig?: ProjectConfig | null;
  /** Cotizaciones con paquetería (si el negocio las usa). */
  quotes?: CarrierQuotes;
}

type Errors = Record<string, string>;

/** Un campo con su etiqueta visible y su error asociado. Vive FUERA del componente: si se
 *  definiera dentro, cada tecla lo recrearía y el input perdería el foco. */
const Field = ({ name, label, optional, span2, error, children }: { name: string; label: string; optional?: boolean; span2?: boolean; error?: string; children: React.ReactNode }) => (
  <div className={`lm-field ${span2 ? 'lm-span-2' : ''}`}>
    <label className="lm-label" htmlFor={`lm-${name}`}>{label} {optional && <i>(opcional)</i>}</label>
    {children}
    {error && <p className="lm-error" id={`lm-${name}-err`} role="alert">{error}</p>}
  </div>
);


export const AddressStep: React.FC<Props> = ({ checkout, dbConfig, quotes }) => {
  const {
    customerData, updateCustomerData, updateBillingAddressField, handlePostalCodeChange, handleColoniaSelect,
    colonias, isLoadingColonias, isShippingAvailable, setStep, handleWhatsAppQuote,
    cartCurrency, insuranceOptIn, setInsuranceOptIn,
    deliveryMethod, setDeliveryMethod, setShippingOptionId,
  } = checkout;
  const sel = useShippingSelection(checkout, dbConfig, quotes);

  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const a = customerData.billing_address;

  const offersInsurance = sel.ships && isInsuranceOffered(dbConfig) && !sel.wantsPickup;
  // El seguro va solo sobre lo que se envía (no sobre boletos/accesos), igual que el backend.
  const insuranceAmount = calculateInsurance(sel.shippableSubtotal, dbConfig, true);

  const asksCity = !!quotes?.enabled || sel.ownShippingOnly || !sel.needsAddress;

  const validate = (): Errors => {
    const e: Errors = {};
    if (!customerData.name.trim()) e.name = 'Escribe tu nombre completo.';
    if (!/^\S+@\S+\.\S+$/.test(customerData.email.trim())) e.email = 'Escribe un correo válido, ahí llegará tu confirmación.';
    if (customerData.phone.length < 10) e.phone = 'El teléfono debe tener 10 dígitos.';
    if (sel.ships && sel.useOptions && !sel.selected && (sel.wantsPickup || sel.postalOk)) {
      e.shipping_option = sel.wantsPickup ? 'Esta opción no está disponible.' : quotes?.enabled && quotes.status === 'loading' ? 'Espera un momento: estamos cotizando tu envío.' : 'Elige cómo quieres recibir tu pedido.';
    }
    if (sel.asksAddress) {
      if (!a.postal_code) e.postal_code = 'Escribe tu código postal.';
      else if (!sel.postalOk) e.postal_code = sel.postalError;
      else if (sel.needsAddress && !isShippingAvailable) e.postal_code = 'Aún no enviamos a este código postal.';
      if (!a.state.trim()) e.state = 'Escribe tu estado.';
      if (asksCity && !a.city.trim()) e.city = 'Escribe tu ciudad o municipio.';
      if (!a.neighborhood.trim()) e.neighborhood = 'Elige o escribe tu colonia.';
      if (!a.street.trim()) e.street = 'Escribe tu calle.';
      if (!a.number_ext.trim()) e.number_ext = 'Falta el número exterior.';
    }
    return e;
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    const first = Object.keys(e)[0];
    if (first) {
      // Lleva al primer campo con error para que no se quede "sin hacer nada"
      (formRef.current?.querySelector(`[name="${first}"]`) as HTMLElement | null)?.focus();
      return;
    }
    setStep('payment');
  };

  const aria = (name: string) => ({ id: `lm-${name}`, name, 'aria-invalid': !!errors[name], 'aria-describedby': errors[name] ? `lm-${name}-err` : undefined });

  return (
    <form ref={formRef} onSubmit={submit} noValidate>
      <section className="lm-panel">
        <h2 className="lm-h2">Tus datos</h2>
        <p className="lm-hint" style={{ marginBottom: '1.25rem' }}>Te enviaremos la confirmación por correo.</p>
        <div className="lm-form-grid">
          <Field error={errors.name} name="name" label="Nombre completo" span2>
            <input {...aria('name')} className="lm-input" type="text" autoComplete="name" value={customerData.name} onChange={(e) => updateCustomerData('name', e.target.value)} />
          </Field>
          <Field error={errors.email} name="email" label="Correo electrónico">
            <input {...aria('email')} className="lm-input" type="email" autoComplete="email" inputMode="email" value={customerData.email} onChange={(e) => updateCustomerData('email', e.target.value)} />
          </Field>
          <Field error={errors.phone} name="phone" label="Teléfono (WhatsApp)">
            <input {...aria('phone')} className="lm-input" type="tel" autoComplete="tel-national" inputMode="numeric" placeholder="10 dígitos" value={customerData.phone} onChange={(e) => updateCustomerData('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} />
          </Field>
        </div>
      </section>

      {sel.useOptions && sel.offersPickup && sel.offersShipping && (
        <section className="lm-panel" aria-labelledby="lm-delivery-h">
          <h2 className="lm-h2" id="lm-delivery-h">¿Cómo quieres recibirlo?</h2>
          <div className="lm-choice-row" role="radiogroup" aria-labelledby="lm-delivery-h">
            <label className="lm-check"><input type="radio" name="delivery" checked={deliveryMethod === 'ship'} onChange={() => setDeliveryMethod('ship')} />
              <span className="lm-check__text"><b><span style={{ display: 'inline-flex', gap: '.5rem', alignItems: 'center' }}><Truck size={16} aria-hidden="true" /> Envío a domicilio</span></b><span>Lo llevamos a tu dirección.</span></span></label>
            <label className="lm-check"><input type="radio" name="delivery" checked={deliveryMethod === 'pickup'} onChange={() => setDeliveryMethod('pickup')} />
              <span className="lm-check__text"><b><span style={{ display: 'inline-flex', gap: '.5rem', alignItems: 'center' }}><StoreIcon size={16} aria-hidden="true" /> {sel.pickupOption?.label || 'Recoger en tienda'}</span><span className="lm-num">{sel.pickupOption && sel.pickupOption.price_cents > 0 ? money(sel.pickupOption.price_cents, cartCurrency) : 'Gratis'}</span></b><span>Pasas por tu pedido.</span></span></label>
          </div>
        </section>
      )}

      {sel.wantsPickup && dbConfig?.pickup_config && (
        <section className="lm-panel" aria-label="Datos para recoger tu pedido">
          <h2 className="lm-h2">Recoge tu pedido aquí</h2>
          <p style={{ margin: '0 0 .5rem' }}><b>{dbConfig.pickup_config.address}</b></p>
          {dbConfig.pickup_config.hours && <p className="lm-hint" style={{ display: 'flex', gap: '.4rem', alignItems: 'center' }}><Clock size={14} aria-hidden="true" /> {dbConfig.pickup_config.hours}</p>}
          {dbConfig.pickup_config.instructions && <p className="lm-hint">{dbConfig.pickup_config.instructions}</p>}
          <p className="lm-hint">Te avisamos por correo cuando esté listo.</p>
        </section>
      )}

      {sel.asksAddress && (
        <section className="lm-panel">
          <h2 className="lm-h2">{sel.needsAddress ? 'Dirección de entrega' : 'Dirección de facturación'}</h2>
          <p className="lm-hint" style={{ marginBottom: '1.25rem' }}>{sel.needsAddress ? '' : 'Este pedido no lleva envío; usamos estos datos para tu compra. '}Con tu código postal te sugerimos la colonia y el estado.</p>
          <div className="lm-form-grid">
            <Field error={errors.postal_code} name="postal_code" label="Código postal">
              <div style={{ position: 'relative' }}>
                <input {...aria('postal_code')} className="lm-input" type="text" autoComplete="postal-code" inputMode="numeric" maxLength={10} value={a.postal_code} onChange={(e) => handlePostalCodeChange(e.target.value)} />
                {isLoadingColonias && <Loader2 className="animate-spin" size={18} aria-label="Buscando colonias" style={{ position: 'absolute', right: 12, top: 15, color: 'var(--lm-mute)' }} />}
              </div>
            </Field>
            <Field error={errors.state} name="state" label="Estado">
              <input {...aria('state')} className="lm-input" type="text" autoComplete="address-level1" value={a.state} onChange={(e) => updateBillingAddressField('state', e.target.value)} />
            </Field>
            {asksCity && (
              <Field error={errors.city} name="city" label="Ciudad o municipio" span2>
                <input {...aria('city')} className="lm-input" type="text" autoComplete="address-level2" value={a.city} onChange={(e) => updateBillingAddressField('city', e.target.value)} />
              </Field>
            )}
            <Field error={errors.neighborhood} name="neighborhood" label="Colonia" span2>
              {colonias.length > 0 ? (
                <select {...aria('neighborhood')} className="lm-select" value={a.neighborhood} onChange={(e) => { const c = colonias.find((x) => x.placeName === e.target.value); if (c) handleColoniaSelect(c); }}>
                  <option value="">Selecciona tu colonia</option>
                  {colonias.map((c, i) => <option key={i} value={c.placeName}>{c.placeName}</option>)}
                </select>
              ) : (
                <input {...aria('neighborhood')} className="lm-input" type="text" autoComplete="address-level3" value={a.neighborhood} onChange={(e) => updateBillingAddressField('neighborhood', e.target.value)} />
              )}
            </Field>
            <Field error={errors.street} name="street" label="Calle" span2>
              <input {...aria('street')} className="lm-input" type="text" autoComplete="address-line1" value={a.street} onChange={(e) => updateBillingAddressField('street', e.target.value)} />
            </Field>
            <Field error={errors.number_ext} name="number_ext" label="Número exterior">
              <input {...aria('number_ext')} className="lm-input" type="text" autoComplete="address-line2" value={a.number_ext} onChange={(e) => updateBillingAddressField('number_ext', e.target.value)} />
            </Field>
            <Field error={errors.number_int} name="number_int" label="Número interior" optional>
              <input {...aria('number_int')} className="lm-input" type="text" value={a.number_int || ''} onChange={(e) => updateBillingAddressField('number_int', e.target.value)} />
            </Field>
            {sel.needsAddress && (
              <Field error={errors.references} name="references" label="Referencias para el repartidor" optional span2>
                <input {...aria('references')} className="lm-input" type="text" value={a.references || ''} onChange={(e) => updateBillingAddressField('references', e.target.value)} />
              </Field>
            )}
            <Field error={errors.tax_id} name="tax_id" label="RFC" optional span2>
              <input {...aria('tax_id')} className="lm-input" type="text" autoCapitalize="characters" placeholder="XAXX010101000" value={customerData.tax_id || ''} onChange={(e) => updateCustomerData('tax_id', e.target.value.toUpperCase())} />
              <p className="lm-hint">No emitimos facturas automáticamente. Si la necesitas, pídela por WhatsApp al terminar tu compra.</p>
            </Field>
          </div>

          {sel.needsAddress && !isShippingAvailable && a.postal_code.length >= 4 && (
            <div className="lm-alert lm-alert--error" role="alert" style={{ marginTop: '1rem' }}>
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                Todavía no enviamos a este código postal.
                {STORE_CONFIG.rawWhatsApp && (
                  <div><button type="button" className="lm-link" onClick={handleWhatsAppQuote}><MessageCircle size={14} aria-hidden="true" /> Cotizar por WhatsApp</button></div>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {sel.needsAddress && sel.useOptions && sel.offersShipping && (
        <section className="lm-panel" aria-labelledby="lm-ship-h">
          <h2 className="lm-h2" id="lm-ship-h">Opciones de envío</h2>
          {!a.postal_code ? (
            <p className="lm-hint">Escribe tu código postal para ver las opciones de envío.</p>
          ) : !sel.postalOk ? (
            <p className="lm-hint" role="status">{sel.postalError}</p>
          ) : quotes?.enabled && (!a.state.trim() || !a.city.trim()) ? (
            <p className="lm-hint">Completa tu estado y ciudad para cotizar el envío con las paqueterías.</p>
          ) : quotes?.enabled && quotes.status === 'loading' ? (
            <p className="lm-hint" role="status" style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}><Loader2 className="animate-spin" size={16} aria-hidden="true" /> Cotizando con las paqueterías…</p>
          ) : quotes?.enabled && quotes.status === 'error' ? (
            <div className="lm-alert lm-alert--error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                {quotes.error}
                <div><button type="button" className="lm-link" onClick={quotes.retry}>Reintentar</button></div>
              </div>
            </div>
          ) : sel.shipOptions.length === 0 ? (
            <div className="lm-alert lm-alert--error" role="alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                Todavía no enviamos a esta zona.
                {STORE_CONFIG.rawWhatsApp && (
                  <div><button type="button" className="lm-link" onClick={handleWhatsAppQuote}><MessageCircle size={14} aria-hidden="true" /> Cotizar por WhatsApp</button></div>
                )}
              </div>
            </div>
          ) : (
            <div role="radiogroup" aria-labelledby="lm-ship-h" className="lm-choice-col">
              {sel.shipOptions.map((o, i) => (
                <label key={o.id} className="lm-check">
                  <input type="radio" name="shipping_option" id={i === 0 ? 'lm-shipping_option' : undefined} checked={sel.selected?.id === o.id} onChange={() => setShippingOptionId(o.id)} aria-describedby={errors.shipping_option ? 'lm-shipping_option-err' : undefined} />
                  <span className="lm-check__text">
                    <b><span>{o.label}</span><span className="lm-num" style={{ color: 'var(--lm-gold-hi)' }}>{o.price_cents === 0 ? 'Gratis' : money(o.price_cents, cartCurrency)}</span></b>
                    {o.eta_text && <span>Llega en {o.eta_text}</span>}
                  </span>
                </label>
              ))}
            </div>
          )}
          {errors.shipping_option && <p className="lm-error" id="lm-shipping_option-err" role="alert">{errors.shipping_option}</p>}
        </section>
      )}

      {/* El seguro se elige AQUÍ, antes de pagar: el pago se crea al pasar al siguiente paso con el monto definitivo */}
      {offersInsurance && insuranceAmount > 0 && (
        <label className="lm-check" style={{ marginTop: '1rem' }}>
          <input type="checkbox" checked={insuranceOptIn} onChange={(e) => setInsuranceOptIn(e.target.checked)} />
          <span className="lm-check__text">
            <b>
              <span style={{ display: 'inline-flex', gap: '.5rem', alignItems: 'center' }}><ShieldCheck size={16} aria-hidden="true" /> Agregar seguro de envío</span>
              <span className="lm-num" style={{ color: 'var(--lm-gold-hi)' }}>+{money(insuranceAmount, cartCurrency)}</span>
            </b>
            <span>Cubre pérdida o daño durante el envío ({insurancePercent(dbConfig)}% del valor de tus productos).</span>
          </span>
        </label>
      )}

      {Object.keys(errors).length > 0 && (
        <div className="lm-alert lm-alert--error" role="alert" style={{ marginTop: '1rem' }}>
          <AlertTriangle size={18} aria-hidden="true" /> Revisa los campos marcados para continuar.
        </div>
      )}

      <button type="submit" className="lm-btn lm-btn--block" style={{ marginTop: '1.25rem' }} disabled={sel.needsAddress && !isShippingAvailable}>
        Continuar al pago <ArrowRight size={18} aria-hidden="true" />
      </button>
    </form>
  );
};
