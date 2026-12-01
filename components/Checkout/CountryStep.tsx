import { SUPPORTED_COUNTRIES } from '../../config';
import { ArrowRight, MessageCircle, AlertCircle } from 'lucide-react';
import { STORE_CONFIG } from '../../config';
import type { CheckoutContext, ProjectConfig } from '../../interfaces/config.interface';

interface CountryStepProps {
  checkout: CheckoutContext;
  dbConfig: ProjectConfig;
}

/** Solo se muestra si la tienda vende a más de un país (con uno solo, el checkout lo salta). */
export const CountryStep = ({ checkout, dbConfig }: CountryStepProps) => {
  const { selectedCountry, setSelectedCountry, setStep, handleWhatsAppQuote, updateBillingAddressField } = checkout;

  const isInternational = !!selectedCountry && selectedCountry !== dbConfig.origin_country;
  const hasIntlRate = Number(dbConfig.shipping_intl_cost) > 0;
  const needsQuote = isInternational && !hasIntlRate;
  const name = (code: string) => SUPPORTED_COUNTRIES[code as keyof typeof SUPPORTED_COUNTRIES]?.name || code;

  const next = () => {
    if (!selectedCountry) return;
    updateBillingAddressField('country', selectedCountry);
    setStep('address');
  };

  return (
    <section className="lm-panel">
      <h2 className="lm-h2">¿A dónde enviamos?</h2>
      <p className="lm-hint" style={{ marginBottom: '1.25rem' }}>Elige tu país para calcular el envío.</p>

      <div className="lm-field">
        <label className="lm-label" htmlFor="lm-country">País</label>
        <select id="lm-country" className="lm-select" value={selectedCountry || ''} onChange={(e) => setSelectedCountry(e.target.value)} autoComplete="country">
          <option value="" disabled>Selecciona tu país</option>
          {Object.entries(SUPPORTED_COUNTRIES).map(([code, info]) => (
            <option key={code} value={code}>{info.flag} {info.name}</option>
          ))}
        </select>
      </div>

      {needsQuote && (
        <div className="lm-alert" style={{ marginTop: '1rem' }}>
          <AlertCircle size={18} aria-hidden="true" />
          <div>
            <b style={{ color: 'var(--lm-ink)' }}>Este envío se cotiza aparte</b>
            <p style={{ margin: '.25rem 0 0' }}>Enviamos a {name(selectedCountry!)}, pero el costo se calcula manualmente.</p>
            {STORE_CONFIG.rawWhatsApp && (
              <button className="lm-btn lm-btn--sm" style={{ marginTop: '.75rem' }} onClick={handleWhatsAppQuote}>
                <MessageCircle size={16} aria-hidden="true" /> Cotizar por WhatsApp
              </button>
            )}
          </div>
        </div>
      )}

      {isInternational && !needsQuote && (
        <div className="lm-alert" style={{ marginTop: '1rem' }}><AlertCircle size={18} aria-hidden="true" /> Se aplicará la tarifa de envío internacional.</div>
      )}

      <button className="lm-btn lm-btn--block" style={{ marginTop: '1.5rem' }} disabled={!selectedCountry || needsQuote} onClick={next}>
        Continuar <ArrowRight size={18} aria-hidden="true" />
      </button>
    </section>
  );
};
