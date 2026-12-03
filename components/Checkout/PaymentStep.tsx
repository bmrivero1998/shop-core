import React, { useState } from 'react';
import { ShieldCheck, Loader2, ShoppingBag, MapPin, User, ChevronDown, ChevronUp, Package } from 'lucide-react';
import { useCart } from '../../CartContext';
import type { ProjectConfig } from '../../interfaces/config.interface';
import type { useShippingSelection } from '../../hooks/useShippingSelection';
import { computeCheckoutTotals } from '../../utils/checkoutTotals';
import { STORE_CONFIG } from '../../config';
import { money } from '../../utils/money';

// --- IMPORTACIÓN DE PASARELAS MODULARIZADAS ---
import { MercadoPagoForm } from './MercadoPagoForm';
import { PayPalPaymentForm } from './PaypalForm';
import { StripeForm } from './StripeForm';

interface PaymentStepProps {
  provider: 'stripe' | 'paypal' | 'mercadopago';
  paymentData: any;
  customerData: any;
  dbConfig: ProjectConfig;
  /** Opción de envío elegida en el paso anterior (la misma que se mandó al backend). */
  selection?: ReturnType<typeof useShippingSelection>;
  insuranceOptIn?: boolean;
  onEdit?: () => void;
}

export const PaymentStep: React.FC<PaymentStepProps> = ({ provider, paymentData, customerData, dbConfig, selection, insuranceOptIn, onEdit }) => {
  const { cart } = useCart();
  const [showProducts, setShowProducts] = useState(false);

  if (!paymentData) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-(--shop-subtle)">
        <Loader2 className="animate-spin mb-2" size={32} />
        <span className="text-xs font-bold uppercase">Iniciando terminal segura...</span>
      </div>
    );
  }

  // El backend cobra en la moneda base del proyecto y calcula el envío con el
  // país de facturación (incluido el envío gratis), así que aquí replicamos lo mismo.
  const cartCurrency = dbConfig.base_currency || 'MXN';
  const destCountry = customerData.billing_address?.country || 'MX';

  const productsSubtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  // Mismo cálculo que el backend (zonas, paquetería, recoger, envío gratis y seguro).
  const totals = computeCheckoutTotals({
    subtotal: productsSubtotal,
    config: dbConfig,
    destinationCountry: destCountry,
    isPhysical: STORE_CONFIG.businessType === 'physical',
    insuranceOptIn,
    ...(selection?.useOptions
      ? { destination: selection.destination, selectedOption: selection.selected, weightGrams: selection.weightGrams }
      : {}),
  });
  const shippingCost = totals.shippingCost;
  const finalTotal = totals.total;
  const shippingLabel = totals.shippingOption?.label
    ?? (totals.shippingType === 'international' ? 'Envío internacional' : 'Envío');

  const formatCurrency = (amount: number, currency: string) => money(amount, currency);

  return (
    <div className="space-y-6 animate-[shop-fade-in-up_0.5s_ease-out] w-full max-w-lg mx-auto">
      
      {/* --- RESUMEN DEL PEDIDO (Tu diseño original) --- */}
      <div className="bg-(--shop-surface-2) p-5 rounded-2xl border border-(--shop-line) shadow-sm overflow-hidden">
        <div 
          className="flex items-center justify-between mb-4 text-(--shop-muted) border-b border-(--shop-line) pb-2 cursor-pointer hover:text-(--shop-muted) transition"
          onClick={() => setShowProducts(!showProducts)}
        >
          <div className="flex items-center gap-2">
            <ShoppingBag size={16} />
            <span className="text-[10px] font-black uppercase tracking-widest">Resumen del Pedido</span>
          </div>
          {showProducts ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </div>

        {/* Lista de Productos Desplegable */}
        {showProducts && (
          <div className="mb-4 space-y-3 animate-[shop-fade-in-down_0.3s_ease-out]">
            {cart.map((item) => (
              <div key={item.uuid} className="flex gap-3 text-sm border-b border-(--shop-line) pb-2 last:border-0">
                <div className="w-12 h-12 bg-(--shop-surface) rounded-lg border border-(--shop-line) flex items-center justify-center shrink-0 overflow-hidden">
                   {item?.image ? (
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                   ) : (
                      <Package size={20} className="text-(--shop-subtle)" />
                   )}
                </div>
                <div className="flex-1">
                  <p className="font-bold text-(--shop-text) line-clamp-1">{item.name}</p>
                  {item.selectedVariant && (
                    <p className="text-xs text-(--shop-muted)">Var: {item.selectedVariant.variant_name}</p>
                  )}
                  <p className="text-xs text-(--shop-muted)">Cant: {item.quantity}</p>
                </div>
                <div className="font-medium text-(--shop-text)">
                  {formatCurrency(item.price * item.quantity, cartCurrency)}
                </div>
              </div>
            ))}
          </div>
        )}
        
        {/* Desglose de Costos */}
        <div className="space-y-1 mb-3 pt-2">
           <div className="flex justify-between items-center text-xs text-(--shop-muted)">
             <span>Subtotal</span>
             <span>{formatCurrency(productsSubtotal, cartCurrency)}</span>
           </div>
           <div className="flex justify-between items-center text-xs text-(--shop-muted)">
             <span>{shippingLabel}</span>
             <span>{shippingCost > 0 ? formatCurrency(shippingCost, cartCurrency) : 'Gratis'}</span>
           </div>
           {totals.insuranceCost > 0 && (
             <div className="flex justify-between items-center text-xs text-(--shop-muted)">
               <span>Seguro de envío</span>
               <span>{formatCurrency(totals.insuranceCost, cartCurrency)}</span>
             </div>
           )}
        </div>

        <div className="flex justify-between items-end mb-1 pt-2 border-t border-(--shop-line)">
          <span className="text-(--shop-muted) text-sm font-medium">Total a Pagar</span>
          <span className="text-2xl font-black text-(--shop-text) tracking-tight">
            {formatCurrency(finalTotal, cartCurrency)}
          </span>
        </div>
      </div>

      {/* --- CONFIRMACIÓN DE DATOS (Tu diseño original) --- */}
      <div className="bg-(--shop-surface) p-5 rounded-2xl border border-(--shop-line) shadow-sm space-y-3">
         <div className="flex items-center gap-2 mb-2 text-(--shop-subtle) border-b border-(--shop-line) pb-2">
          <ShieldCheck size={16} />
          <span className="text-[10px] font-black uppercase tracking-widest">Datos de entrega</span>
          {onEdit && (
            <button type="button" onClick={onEdit} className="ml-auto text-xs font-semibold text-(--shop-accent) hover:underline">
              Cambiar
            </button>
          )}
        </div>

        <div className="flex items-start gap-3">
            <User size={16} className="text-(--shop-subtle) mt-0.5 shrink-0"/>
            <div>
                <p className="text-sm font-bold text-(--shop-text)">{customerData.name}</p>
                <p className="text-xs text-(--shop-muted)">{customerData.email}</p>
                <p className="text-xs text-(--shop-muted)">{customerData.phone}</p>
            </div>
        </div>

        <div className="flex items-start gap-3">
            <MapPin size={16} className="text-(--shop-subtle) mt-0.5 shrink-0"/>
            <div>
                <p className="text-xs text-(--shop-muted) font-medium">
                    {customerData.billing_address.street} {customerData.billing_address.number_ext}
                    {customerData.billing_address.number_int ? ` Int ${customerData.billing_address.number_int}` : ''}
                </p>
                <p className="text-xs text-(--shop-muted)">
                    {customerData.billing_address.neighborhood}, {customerData.billing_address.postal_code}
                </p>
                <p className="text-xs text-(--shop-muted)">
                    {customerData.billing_address.city}, {customerData.billing_address.state}, {customerData.billing_address.country}
                </p>
            </div>
        </div>
      </div>

      {/* --- FORMULARIOS DE PASARELA (Switch dinámico) --- */}
      {provider === 'stripe' && paymentData?.clientSecret && (
        <StripeForm 
          clientSecret={paymentData.clientSecret} 
          customerData={customerData} 
          finalTotal={finalTotal} 
          cartCurrency={cartCurrency} 
        />
      )}

      {provider === 'paypal' && paymentData?.ppOrderId && (
        <PayPalPaymentForm 
          ppOrderId={paymentData.ppOrderId} 
          currency={dbConfig.base_currency} 
        />
      )}

      {provider === 'mercadopago' && paymentData?.preferenceId && (
        <MercadoPagoForm 
          preferenceId={paymentData.preferenceId} 
        />
      )}
    </div>
  );
};