import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useCart } from './CartContext';
import { STORE_CONFIG, SUPPORTED_COUNTRIES } from './config';
import { useCheckout } from './hooks/useCheckout';
import { useShippingSelection } from './hooks/useShippingSelection';
import { useCartRefresh } from './hooks/useCartRefresh';
import { checkoutLine } from './utils/bundle';

import { EmptyCart } from './components/Checkout/EmptyCart';
import { CheckoutProgress } from './components/Checkout/CheckoutProgress';
import { CountryStep } from './components/Checkout/CountryStep';
import { AddressStep } from './components/Checkout/AddressStep';
import { PaymentStep } from './components/Checkout/PaymentStep';

import { Loader2, AlertCircle } from 'lucide-react';
import type { ProjectConfig } from './interfaces/config.interface';

/** Si la tienda solo vende en un país, no se pregunta. */
const ONLY_COUNTRY = Object.keys(SUPPORTED_COUNTRIES).length === 1 ? Object.keys(SUPPORTED_COUNTRIES)[0] : null;

/** Pedido sin pagar de esta visita: el siguiente lo reemplaza y suelta lo que tenía apartado. */
const PENDING_ORDER_KEY = 'metritrak_pending_order';

export const CheckoutPage = () => {
  const { cart, cartCurrency } = useCart();
  const checkout = useCheckout();
  const { notices, ready: cartReady } = useCartRefresh();
  const { step, setStep, customerData, setLoading, selectedCountry, setSelectedCountry, updateBillingAddressField } = checkout;

  const [dbConfig, setDbConfig] = useState<ProjectConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  
  // Estados para manejar los datos de la pasarela (Gazel Shop: solo PayPal)
  const [paymentData, setPaymentData] = useState<any>(null);
  const [apiError, setApiError] = useState('');

  const intentCreatedRef = useRef(false);
  /** Cambia al regresar a los datos: la respuesta de un pago anterior se ignora. */
  const attemptRef = useRef(0);

  // ✅ Hook 1: Carga de configuración del proyecto
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await axios.get(
          `${STORE_CONFIG.API_URL}/projects_config/${STORE_CONFIG.PROJECT_UUID}/config`
        );
        // Acepta la config directa o envuelta en { success, data }.
        setDbConfig(data?.data ?? data);
      } catch (error) {
        console.error('Error loading config:', error);
      } finally {
        setConfigLoading(false);
      }
    };

    fetchConfig();
  }, []);

  const sel = useShippingSelection(checkout, dbConfig);

  // Un solo país y es el de la tienda: directo a los datos.
  useEffect(() => {
    if (step !== 'country' || !ONLY_COUNTRY || !dbConfig || dbConfig.origin_country !== ONLY_COUNTRY) return;
    setSelectedCountry(ONLY_COUNTRY);
    updateBillingAddressField('country', ONLY_COUNTRY);
    setStep('address');
  }, [step, dbConfig]);

  // Si regresa a cambiar sus datos, el pago preparado ya no sirve (monto o dirección).
  useEffect(() => {
    if (step === 'payment') return;
    attemptRef.current += 1;
    setPaymentData(null);
    setApiError('');
    intentCreatedRef.current = false;
  }, [step]);

  // ✅ Hook 2: Creación de Intención de Pago
  useEffect(() => {
    if (!dbConfig) return;
    if (step !== 'payment') return;
    if (paymentData) return;
    if (intentCreatedRef.current) return;

    const createPaymentIntent = async () => {
      setLoading(true);
      setApiError('');
      intentCreatedRef.current = true;
      const attempt = attemptRef.current;

      try {
        const replaces = sessionStorage.getItem(PENDING_ORDER_KEY);
        const payload = {
          project_uuid: STORE_CONFIG.PROJECT_UUID,
          // Combos llevan bundle_selections (talla de cada pieza); lo demás va igual que antes.
          items: cart.map(checkoutLine),
          customer_data: {
            name: customerData.name,
            email: customerData.email,
            phone: customerData.phone,
            ...(customerData.tax_id ? { tax_id: customerData.tax_id } : {}),
            billing_address: customerData.billing_address,
            shipping_address: STORE_CONFIG.businessType === 'physical' 
                ? (customerData.shipping_address || customerData.billing_address) 
                : customerData.billing_address 
          },
          success_url:  `${window.location.origin}/checkout/success` || "https://example.com/success",
          failure_url: `${window.location.origin}/checkout/cancel` || "https://example.com/cancel",
          locale: STORE_CONFIG.locale || 'es-MX',
          ...(replaces ? { replaces_order_uuid: replaces } : {}),
          // Zonas o recoger en tienda: el servidor recalcula el costo con este id.
          ...(sel.useOptions && sel.selected ? { shipping_option_id: sel.selected.id } : {}),
        };

        const baseUrl = STORE_CONFIG.API_URL.replace(/\/v1\/?$/, '');
        const { data } = await axios.post(
          `${baseUrl}/v2/payments/${STORE_CONFIG.provider}/create-intent`,
          payload
        );

        // Aunque ya haya regresado: ese pedido existe y el siguiente tiene que soltarlo.
        if (data?.data?.orderUuid) sessionStorage.setItem(PENDING_ORDER_KEY, data.data.orderUuid);
        if (attempt !== attemptRef.current) return;
        if (data.success && data.data) {
          setPaymentData(data.data);
        } else {
          throw new Error(data.error || 'Error al crear la intención de pago');
        }
      } catch (error: any) {
        if (attempt !== attemptRef.current) return;
        setApiError(error?.response?.data?.error || error.message);
        intentCreatedRef.current = false;
      } finally {
        setLoading(false);
      }
    };

    createPaymentIntent();
  }, [
    dbConfig,
    step,
    cart,
    cartCurrency,
    customerData,
    selectedCountry,
    paymentData,
    setLoading,
    sel.useOptions,
    sel.selected?.id,
  ]);

  if (configLoading || !cartReady) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="animate-spin text-gray-400" size={40} />
      </div>
    );
  }

  if (!dbConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-500 font-medium">
        Error cargando configuración de la tienda.
      </div>
    );
  }

  const cartNotices = notices.length > 0 && (
    <div role="status" className="max-w-lg mx-auto mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900 space-y-1">
      {notices.map((n) => <p key={n}>{n}</p>)}
    </div>
  );

  if (cart.length === 0) {
    return <>{cartNotices}<EmptyCart /></>;
  }

  const renderStep = () => {
    switch (step) {
      case 'country':
        return <CountryStep dbConfig={dbConfig} checkout={checkout} />;
      case 'address':
        return <AddressStep checkout={checkout} sel={sel} dbConfig={dbConfig} />;
      case 'payment':
        return (
          <>
            {apiError && (
              <div className="max-w-lg mx-auto mb-4 p-4 bg-red-50 border border-red-100 rounded-xl flex items-center gap-3 text-red-600">
                <AlertCircle size={20} />
                <div>
                  <p className="text-sm font-bold">{apiError}</p>
                  <button type="button" onClick={() => setStep('address')} className="min-h-[44px] text-sm font-bold underline">Revisar mis datos</button>
                </div>
              </div>
            )}
            {!apiError && <PaymentStep
              provider="paypal"
              paymentData={paymentData}
              customerData={customerData}
              dbConfig={dbConfig}
              shipping={sel}
              onEdit={() => setStep('address')}
            />}
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-white pb-20">
      <CheckoutProgress step={step} withCountry={!ONLY_COUNTRY || dbConfig.origin_country !== ONLY_COUNTRY} />
      <div className="container mx-auto px-4">
        {cartNotices}
        {renderStep()}
      </div>
    </div>
  );
};