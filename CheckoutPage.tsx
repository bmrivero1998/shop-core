import React, { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { AlertCircle, Loader2 } from 'lucide-react';
import { useCart } from './CartContext';
import { STORE_CONFIG, SUPPORTED_COUNTRIES } from './config';
import { useCheckout } from './hooks/useCheckout';
import { useProjectConfig } from './hooks/useProjectConfig';
import { isInsuranceOffered } from './utils/checkoutTotals';
import { useShippingSelection } from './hooks/useShippingSelection';
import { useCarrierQuotes } from './hooks/useCarrierQuotes';
import { useCartRefresh } from './hooks/useCartRefresh';

import { EmptyCart } from './components/Checkout/EmptyCart';
import { CheckoutProgress } from './components/Checkout/CheckoutProgress';
import { OrderSummary } from './components/Checkout/OrderSummary';
import { CountryStep } from './components/Checkout/CountryStep';
import { AddressStep } from './components/Checkout/AddressStep';
import { PaymentStep } from './components/Checkout/PaymentStep';

export interface ProjectConfig {
  project_uuid: string;
  base_currency: string;
  shipping_local_cost: number;
  shipping_intl_cost: number;
  free_shipping_threshold: number;
  support_email: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  origin_country: string;
  insurance_enabled?: boolean | 0 | 1;
  insurance_percent?: number;
}

const COUNTRY_CODES = Object.keys(SUPPORTED_COUNTRIES);
/** Con un solo país de venta, preguntarlo es un paso inútil: se salta. */
const SINGLE_COUNTRY = COUNTRY_CODES.length === 1 ? COUNTRY_CODES[0] : null;

export const CheckoutPage = () => {
  const { cart, cartCurrency } = useCart();
  const checkout = useCheckout();
  const { step, setStep, customerData, setLoading, selectedCountry, setSelectedCountry, updateBillingAddressField, insuranceOptIn } = checkout;
  const { config: dbConfig, loading: configLoading } = useProjectConfig();
  // Precios al día: el carrito guardado puede traer precios viejos (el servidor cobra el vigente).
  const { notices: cartNotices } = useCartRefresh();
  const quotes = useCarrierQuotes(checkout, dbConfig as any);
  const sel = useShippingSelection(checkout, dbConfig as any, quotes);

  const [paymentData, setPaymentData] = useState<any>(null);
  const [paymentProvider, setPaymentProvider] = useState<'stripe' | 'paypal' | 'mercadopago'>('stripe');
  const [apiError, setApiError] = useState('');
  const intentCreatedRef = useRef(false);

  useEffect(() => { document.title = `Pagar — ${STORE_CONFIG.storeName}`; }, []);

  // Un solo país: se selecciona solo y se pasa directo a los datos
  useEffect(() => {
    if (SINGLE_COUNTRY && step === 'country') {
      setSelectedCountry(SINGLE_COUNTRY);
      updateBillingAddressField('country', SINGLE_COUNTRY);
      setStep('address');
    }
  }, [step, setSelectedCountry, updateBillingAddressField, setStep]);

  // Si el cliente regresa a editar sus datos, el pago anterior ya no es válido (monto/dirección):
  // se descarta para crear uno nuevo al volver a pagar.
  useEffect(() => {
    if (step !== 'payment' && paymentData) {
      setPaymentData(null);
      intentCreatedRef.current = false;
    }
  }, [step, paymentData]);

  // Crea la intención de pago al entrar al paso de pago
  useEffect(() => {
    if (!dbConfig || step !== 'payment' || paymentData || intentCreatedRef.current) return;

    const createPaymentIntent = async () => {
      setLoading(true);
      setApiError('');
      intentCreatedRef.current = true;
      try {
        // Un carrito de solo boletos/accesos no lleva envío ni dirección de entrega.
        const physical = sel.ships;
        const payload = {
          project_uuid: STORE_CONFIG.PROJECT_UUID,
          items: cart.map((item) => ({ uuid: item.uuid, quantity: item.quantity, variant_uuid: item.selectedVariant?.uuid || null })),
          customer_data: {
            name: customerData.name,
            email: customerData.email,
            phone: customerData.phone,
            billing_address: customerData.billing_address,
            shipping_address: physical ? customerData.shipping_address || customerData.billing_address : customerData.billing_address,
          },
          // Rutas reales de la app (antes apuntaban a /checkout/success, que no existe → 404 tras pagar)
          success_url: `${window.location.origin}/success`,
          failure_url: `${window.location.origin}/cancel`,
          locale: STORE_CONFIG.locale || 'es-MX',
          // Solo `true` cuenta en el backend, y solo si el proyecto ofrece el seguro.
          insurance: physical && isInsuranceOffered(dbConfig) && insuranceOptIn && !sel.wantsPickup,
          // Zonas / recoger en tienda: el backend recalcula el costo con este id.
          ...(sel.useOptions && sel.selected ? { shipping_option_id: sel.selected.id } : {}),
          // Paquetería: la cotización firmada ata el precio al CP y al carrito.
          ...(quotes.enabled && !sel.wantsPickup && quotes.token ? { shipping_quote_token: quotes.token } : {}),
        };

        const baseUrl = STORE_CONFIG.API_URL.replace(/\/v1\/?$/, '');
        const { data } = await axios.post(`${baseUrl}/v2/payments/${STORE_CONFIG.provider}/create-intent`, payload);

        if (data.success && data.data) {
          setPaymentData(data.data);
          if (data.data.clientSecret) setPaymentProvider('stripe');
          else if (data.data.ppOrderId) setPaymentProvider('paypal');
          else if (data.data.preferenceId) setPaymentProvider('mercadopago');
        } else {
          throw new Error(data.error || 'No pudimos preparar el pago.');
        }
      } catch (error: any) {
        setApiError(error?.response?.data?.error || error.message || 'No pudimos preparar el pago.');
        intentCreatedRef.current = false;
      } finally {
        setLoading(false);
      }
    };

    createPaymentIntent();
  }, [dbConfig, step, cart, cartCurrency, customerData, selectedCountry, paymentData, insuranceOptIn, sel.selected?.id, sel.wantsPickup, sel.ships, quotes.token, setLoading]);

  if (configLoading) {
    return (
      <div className="lm-shop"><div className="lm-result" role="status"><Loader2 className="animate-spin" size={32} style={{ color: 'var(--lm-gold)' }} aria-hidden="true" /><p>Cargando…</p></div></div>
    );
  }

  if (!dbConfig) {
    return (
      <div className="lm-shop">
        <div className="lm-result">
          <AlertCircle size={36} aria-hidden="true" style={{ color: 'var(--lm-gold)' }} />
          <h1>No pudimos cargar el pago</h1>
          <p>Revisa tu conexión e intenta de nuevo. Tu carrito sigue guardado.</p>
          <button className="lm-btn" onClick={() => window.location.reload()}>Reintentar</button>
        </div>
      </div>
    );
  }

  if (cart.length === 0) return <EmptyCart />;

  const renderStep = () => {
    switch (step) {
      case 'country':
        return <CountryStep dbConfig={dbConfig as any} checkout={checkout as any} />;
      case 'address':
        return <AddressStep checkout={checkout} dbConfig={dbConfig as any} quotes={quotes} />;
      case 'payment':
        return (
          <>
            {apiError && (
              <div className="lm-alert lm-alert--error" role="alert" style={{ marginBottom: '1rem' }}>
                <AlertCircle size={18} aria-hidden="true" />
                <div>
                  <b style={{ color: 'var(--lm-ink)' }}>No pudimos preparar tu pago</b>
                  <p style={{ margin: '.25rem 0 0' }}>{apiError}</p>
                  <button className="lm-link" onClick={() => setStep('address')}>Revisar mis datos</button>
                </div>
              </div>
            )}
            <PaymentStep
              provider={paymentProvider}
              paymentData={paymentData}
              customerData={customerData}
              dbConfig={dbConfig as any}
              insuranceOptIn={insuranceOptIn && !sel.wantsPickup}
              shipping={{ useOptions: sel.useOptions, selected: sel.selected, weightGrams: sel.weightGrams, destination: sel.destination, needsAddress: sel.needsAddress }}
              onEdit={() => setStep('address')}
            />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="lm-shop">
      <div className="lm-wrap">
        <Link to="/store" className="lm-back">← Seguir comprando</Link>
        <h1 className="lm-title" style={{ fontSize: 'clamp(1.5rem, 4vw, 2.1rem)', marginTop: '.75rem' }}>Finalizar compra</h1>
        <CheckoutProgress step={step} withCountry={!SINGLE_COUNTRY} />
        {cartNotices.length > 0 && (
          <div className="lm-alert" role="status" style={{ marginBottom: '1rem' }}>
            <AlertCircle size={18} aria-hidden="true" />
            <div>{cartNotices.map((n) => <p key={n} style={{ margin: 0 }}>{n}</p>)}</div>
          </div>
        )}

        <div className="lm-checkout">
          <div>{renderStep()}</div>
          <OrderSummary
            cart={cart}
            currency={cartCurrency}
            dbConfig={dbConfig as any}
            destinationCountry={step === 'country' ? undefined : customerData.billing_address.country || selectedCountry || undefined}
            insuranceOptIn={insuranceOptIn && !sel.wantsPickup}
            shipping={{ useOptions: sel.useOptions, selected: sel.selected, weightGrams: sel.weightGrams, destination: sel.destination }}
          />
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
