import React, { useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { STORE_CONFIG } from '../../config';
import { AlertTriangle, Loader2, Lock } from 'lucide-react';
import { money } from '../../utils/format';

const stripePromise = STORE_CONFIG.STRIPE_ACCOUNT_ID 
  ? loadStripe(STORE_CONFIG.STRIPE_PUBLIC_KEY, { stripeAccount: STORE_CONFIG.STRIPE_ACCOUNT_ID })
  : loadStripe(STORE_CONFIG.STRIPE_PUBLIC_KEY);

interface StripeFormInnerProps {
  customerData: any;
  finalTotal: number;
  cartCurrency: string;
}

const StripeFormInner = ({ customerData, finalTotal, cartCurrency }: StripeFormInnerProps) => {
  const stripe = useStripe();
  const elements = useElements();
  const [message, setMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setIsProcessing(true);
    setMessage('');

    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/success`, 
          payment_method_data: {
            billing_details: {
              name: customerData.name,
              email: customerData.email,
              phone: customerData.phone,
              address: {
                line1: `${customerData.billing_address.street} ${customerData.billing_address.number_ext}`,
                city: customerData.billing_address.city,
                state: customerData.billing_address.state,
                postal_code: customerData.billing_address.postal_code,
                country: customerData.billing_address.country, 
              },
            },
          },
        },
      });

      if (error) {
        if (error.type === "card_error" || error.type === "validation_error") {
          setMessage(error.message || "Error en los datos de la tarjeta.");
        } else {
          setMessage("Ocurrió un error inesperado al procesar el pago.");
        }
      }
    } catch (e: any) {
        console.error("Error Stripe:", e);
        setMessage("Error de conexión con la pasarela de pagos.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <PaymentElement id="payment-element" options={{ layout: 'tabs' }} />

      {message && (
        <div className="lm-alert lm-alert--error" role="alert" style={{ marginTop: '1rem' }}>
          <AlertTriangle size={18} aria-hidden="true" />
          <span>{message}</span>
        </div>
      )}

      <button type="submit" className="lm-btn lm-btn--block" style={{ marginTop: '1.25rem' }} disabled={isProcessing || !stripe || !elements}>
        {isProcessing ? (
          <><Loader2 className="animate-spin" size={18} aria-hidden="true" /> Procesando tu pago…</>
        ) : (
          <><Lock size={16} aria-hidden="true" /> Pagar {money(finalTotal, cartCurrency)}</>
        )}
      </button>

      <p className="lm-secure"><Lock size={12} aria-hidden="true" /> Pago procesado de forma segura por Stripe</p>
    </form>
  );
};

// --- INTERFAZ CORRECTA PARA LOS PROPS ---
interface StripeFormProps {
  clientSecret: string;
  customerData: any;
  finalTotal: number;
  cartCurrency: string;
}

export const StripeForm = ({ clientSecret, customerData, finalTotal, cartCurrency }: StripeFormProps) => {
  return (
    <Elements 
      stripe={stripePromise} 
      options={{ 
        clientSecret,
        locale: 'es',
        appearance: {
          theme: 'night',
          variables: {
            colorPrimary: '#d4af37',
            colorBackground: '#0b0720',
            colorText: '#f8f6f2',
            colorTextSecondary: '#cfc7b0',
            colorDanger: '#ff8a80',
            borderRadius: '10px',
            fontFamily: 'Raleway, system-ui, sans-serif',
            fontSizeBase: '16px',
          },
        },
      }}
    >
      <StripeFormInner 
        customerData={customerData} 
        finalTotal={finalTotal} 
        cartCurrency={cartCurrency} 
      />
    </Elements>
  );
};