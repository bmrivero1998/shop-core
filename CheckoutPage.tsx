import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { useCart } from './CartContext';
import { STORE_CONFIG } from './config';
import { useCheckout } from './hooks/useCheckout';
import { useCarrierQuotes } from './hooks/useCarrierQuotes';
import { useShippingSelection } from './hooks/useShippingSelection';
import { isInsuranceOffered } from './utils/checkoutTotals';

import { EmptyCart } from './components/Checkout/EmptyCart';
import { CheckoutProgress } from './components/Checkout/CheckoutProgress';
import { OrderSummary } from './components/Checkout/OrderSummary';
import { CountryStep } from './components/Checkout/CountryStep';
import { AddressStep } from './components/Checkout/AddressStep';
import { PaymentStep } from './components/Checkout/PaymentStep';

import { Loader2, AlertCircle } from 'lucide-react';


import type { ProjectConfig as ShopProjectConfig } from './interfaces/config.interface';

export interface ProjectConfig extends ShopProjectConfig {
  project_uuid: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const CheckoutPage = () => {
  const { cart, cartCurrency } = useCart();
  const checkout = useCheckout();
  const { step, setStep, customerData, setLoading, selectedCountry, insuranceOptIn } = checkout;

  const [dbConfig, setDbConfig] = useState<ProjectConfig | null>(null);
  const [configLoading, setConfigLoading] = useState(true);
  
  // Estados para manejar los datos de la pasarela dinámica
  const [paymentData, setPaymentData] = useState<any>(null);
  const [paymentProvider, setPaymentProvider] = useState<'stripe' | 'paypal' | 'mercadopago'>('stripe');
  const [apiError, setApiError] = useState('');

  const intentCreatedRef = useRef(false);

  // Envío: UNA sola cotización por checkout (cada una llama a la paquetería) y una sola fuente
  // de la opción elegida, que comparten el paso de datos, el resumen y el pago.
  const quotes = useCarrierQuotes(checkout, dbConfig);
  const sel = useShippingSelection(checkout, dbConfig, quotes);
  const physical = STORE_CONFIG.businessType === 'physical';

  // ✅ Hook 1: Carga de configuración del proyecto
  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const { data } = await axios.get(
          `${STORE_CONFIG.API_URL}/projects_config/${STORE_CONFIG.PROJECT_UUID}/config`
        );
        setDbConfig(data);
      } catch (error) {
        console.error('Error loading config:', error);
      } finally {
        setConfigLoading(false);
      }
    };

    fetchConfig();
  }, []);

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

      try {
        const payload = {
          project_uuid: STORE_CONFIG.PROJECT_UUID,
          items: cart.map((item) => ({
            uuid: item.uuid,
            quantity: item.quantity,
            variant_uuid: item.selectedVariant?.uuid || null 
          })),
          customer_data: {
            name: customerData.name,
            email: customerData.email,
            phone: customerData.phone,
            billing_address: customerData.billing_address,
            shipping_address: STORE_CONFIG.businessType === 'physical' 
                ? (customerData.shipping_address || customerData.billing_address) 
                : customerData.billing_address 
          },
          success_url: `${window.location.origin}/success`,
          failure_url: `${window.location.origin}/error`,
          locale: STORE_CONFIG.locale || 'es-MX',
          // Solo `true` cuenta en el backend, y solo si el proyecto ofrece el seguro.
          insurance: physical && isInsuranceOffered(dbConfig) && insuranceOptIn && !sel.wantsPickup,
          // Zonas / paquetería / recoger en tienda: el backend recalcula el costo con este id.
          ...(sel.useOptions && sel.selected ? { shipping_option_id: sel.selected.id } : {}),
          // Paquetería: token firmado de la cotización (ata precio, CP y carrito).
          ...(quotes.enabled && !sel.wantsPickup && quotes.token ? { shipping_quote_token: quotes.token } : {}),
        };

        // Stripe vive en /v1/payments; PayPal y Mercado Pago solo existen en /v2/payments/:provider
        const provider = STORE_CONFIG.provider || 'stripe';
        const baseUrl = STORE_CONFIG.API_URL.replace(/\/v1\/?$/, '');
        const createIntentUrl = provider === 'stripe'
          ? `${baseUrl}/v1/payments/create-intent`
          : `${baseUrl}/v2/payments/${provider}/create-intent`;

        const { data } = await axios.post(createIntentUrl, payload);

        if (data.success && data.data) {
          setPaymentData(data.data);
          
          // Detectar automáticamente el proveedor basado en la respuesta del backend
          if (data.data.clientSecret) {
            setPaymentProvider('stripe');
          } else if (data.data.ppOrderId) {
            setPaymentProvider('paypal');
          } else if (data.data.preferenceId) {
            setPaymentProvider('mercadopago');
          }
        } else {
          throw new Error(data.error || 'Error al crear la intención de pago');
        }
      } catch (error: any) {
        setApiError(error.response?.data?.error || error.message);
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
    insuranceOptIn,
    sel.selected?.id,
    sel.wantsPickup,
    quotes.token,
    setLoading,
  ]);

  // Si el comprador regresa a cambiar datos, el cobro anterior ya no vale (otro envío u otro total).
  useEffect(() => {
    if (step !== 'payment') {
      setPaymentData(null);
      intentCreatedRef.current = false;
    }
  }, [step]);

  if (configLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-(--shop-bg)">
        <Loader2 className="animate-spin text-(--shop-accent)" size={40} />
      </div>
    );
  }

  if (!dbConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-(--shop-bg)">
        <div className="text-center text-(--shop-text)">
          <AlertCircle size={40} className="mx-auto mb-4 text-(--shop-accent)" />
          <p className="font-bold">Error cargando configuración</p>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return <EmptyCart />;
  }

  const renderStep = () => {
    switch (step) {
      case 'country':
        return <CountryStep dbConfig={dbConfig} checkout={checkout} />;
      case 'address':
        return <AddressStep checkout={checkout} dbConfig={dbConfig} quotes={quotes} selection={sel} />;
      case 'payment':
        return (
          <>
            {apiError && (
              <div className="max-w-lg mx-auto mb-4 p-4 bg-(--shop-danger)/10 border border-(--shop-danger)/30 rounded-xl flex items-center gap-3 text-(--shop-danger)">
                <AlertCircle size={20} />
                <p className="text-sm font-bold">{apiError}</p>
              </div>
            )}
            <PaymentStep
              provider={paymentProvider}
              paymentData={paymentData}
              customerData={customerData}
              dbConfig={dbConfig}
              selection={sel}
              insuranceOptIn={insuranceOptIn && !sel.wantsPickup}
              onEdit={() => setStep('address')}
            />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-(--shop-bg) font-(family-name:--shop-font)">
      {/* Pasos del checkout (no fijo: en móvil le roba espacio al formulario) */}
      <div className="border-b border-(--shop-line)">
        <div className="max-w-4xl mx-auto px-4 md:px-6 py-2 md:py-4">
          <CheckoutProgress step={step} />
        </div>
      </div>

      {/* Contenido: en el paso de datos, el resumen va a un lado (arriba en móvil). */}
      <main className={`mx-auto px-4 md:px-6 py-5 md:py-8 ${step === 'address' ? 'max-w-6xl' : 'max-w-4xl'}`}>
        {step === 'address' ? (
          <div className="grid grid-cols-1 gap-6 lg:gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
            <div className="order-2 lg:order-1">{renderStep()}</div>
            <div className="order-1 lg:order-2 lg:sticky lg:top-[calc(var(--shop-sticky-top,0px)+1.5rem)]">
              <OrderSummary
                cart={cart}
                currency={dbConfig.base_currency || cartCurrency}
                dbConfig={dbConfig}
                destinationCountry={customerData.billing_address.country || selectedCountry || undefined}
                selection={sel}
                insuranceOptIn={insuranceOptIn && !sel.wantsPickup}
                collapsibleOnMobile
              />
            </div>
          </div>
        ) : (
          <div className="animate-[shop-fade-in-up_0.5s_ease-out]">{renderStep()}</div>
        )}
      </main>
    </div>
  );
};

export default CheckoutPage;
