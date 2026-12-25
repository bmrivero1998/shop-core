import React, { useState } from 'react';
import { ShieldCheck, Loader2, ShoppingBag, MapPin, User, ChevronDown, ChevronUp, Package } from 'lucide-react';
import { useCart } from '../../CartContext';
import type { ProjectConfig } from '../../interfaces/config.interface';
import type { ShippingSelection } from '../../hooks/useShippingSelection';
import { STORE_CONFIG } from '../../config';
import { cartShipping, computeCheckoutTotals } from '../../utils/checkoutTotals';

// --- PASARELA DE PAGO: Gazel Shop solo cobra vía PayPal ---
import { PayPalPaymentForm } from './PaypalForm';

/** Desglose que regresa el servidor al crear el pago (centavos). */
interface ChargeSummary {
  subtotal: number;
  discount_cents: number;
  shipping_cost: number;
  insurance_cost: number;
  total: number;
  currency: string;
}

interface PaymentStepProps {
  provider: 'paypal';
  paymentData: any;
  customerData: any;
  dbConfig: ProjectConfig;
  shipping: ShippingSelection;
  /** Regresar a corregir los datos. */
  onEdit: () => void;
}

export const PaymentStep: React.FC<PaymentStepProps> = ({ paymentData, customerData, dbConfig, shipping, onEdit }) => {
  const { cart, cartCurrency } = useCart();
  const [showProducts, setShowProducts] = useState(false);

  if (!paymentData) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400">
        <Loader2 className="animate-spin mb-2" size={32} />
        <span className="text-xs font-bold uppercase">Iniciando terminal segura...</span>
      </div>
    );
  }

  // Cálculo local (utils/checkoutTotals), solo por si el servidor no manda el desglose.
  const productsSubtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const cartInfo = cartShipping(cart);
  const local = computeCheckoutTotals({
    subtotal: productsSubtotal,
    config: dbConfig,
    destination: shipping.destination,
    selectedOption: shipping.selected,
    weightGrams: cartInfo.weightGrams,
    isPhysical: STORE_CONFIG.businessType === 'physical',
    shippableSubtotal: cartInfo.shippableSubtotal,
    requiresShipping: cartInfo.requiresShipping,
    rateSubtotal: cartInfo.rateSubtotal,
    allFreeShipping: cartInfo.allFreeShipping,
    ownShippingOnly: cartInfo.ownShippingOnly,
  });
  // Lo que el servidor va a cobrar manda (precios vigentes y descuentos automáticos).
  const summary: ChargeSummary | undefined = paymentData.summary;
  const currency = summary?.currency || dbConfig.base_currency || cartCurrency;
  const subtotal = summary?.subtotal ?? productsSubtotal;
  const discount = summary?.discount_cents ?? 0;
  const shippingCost = summary?.shipping_cost ?? local.shippingCost;
  const finalTotal = summary?.total ?? local.total;
  const { shippingType } = local;
  const shippingLabel = shipping.selected ? shipping.selected.label
    : shippingType === 'international' ? 'Envío (Internacional)' : 'Envío (Nacional)';

  const formatCurrency = (amount: number, currency: string) => {
    return new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: currency,
    }).format(amount / 100);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 w-full max-w-lg mx-auto">
      
      {/* --- RESUMEN DEL PEDIDO (Tu diseño original) --- */}
      <div className="bg-gray-50 p-5 rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div 
          className="flex items-center justify-between mb-4 text-gray-500 border-b border-gray-200 pb-2 cursor-pointer hover:text-gray-700 transition"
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
          <div className="mb-4 space-y-3 animate-in slide-in-from-top-2 duration-300">
            {cart.map((item) => (
              <div key={item.uuid} className="flex gap-3 text-sm border-b border-gray-100 pb-2 last:border-0">
                <div className="w-12 h-12 bg-white rounded-lg border border-gray-200 flex items-center justify-center shrink-0 overflow-hidden">
                   {item?.image ? (
                      <img src={item.image} alt={item.name} className="w-full h-full object-cover" />
                   ) : (
                      <Package size={20} className="text-gray-300" />
                   )}
                </div>
                <div className="flex-1">
                  <p className="font-bold text-gray-800 line-clamp-1">{item.name}</p>
                  {item.selectedVariant && (
                    <p className="text-xs text-gray-500">Var: {item.selectedVariant.variant_name}</p>
                  )}
                  <p className="text-xs text-gray-500">Cant: {item.quantity}</p>
                </div>
                <div className="font-medium text-gray-900">
                  {formatCurrency(item.price * item.quantity, item.currency)}
                </div>
              </div>
            ))}
          </div>
        )}
        
        {/* Desglose de Costos */}
        <div className="space-y-1 mb-3 pt-2">
           <div className="flex justify-between items-center text-xs text-gray-500">
             <span>Subtotal</span>
             <span>{formatCurrency(subtotal, currency)}</span>
           </div>
           {discount > 0 && (
             <div className="flex justify-between items-center text-xs text-green-700 font-bold">
               <span>Descuento</span>
               <span>-{formatCurrency(discount, currency)}</span>
             </div>
           )}
           {shipping.ships && (
             <div className="flex justify-between items-center text-xs text-gray-500">
               <span>{shippingLabel}</span>
               <span>{shippingCost > 0 ? formatCurrency(shippingCost, currency) : 'Gratis'}</span>
             </div>
           )}
        </div>

        <div className="flex justify-between items-end mb-1 pt-2 border-t border-gray-200">
          <span className="text-gray-600 text-sm font-medium">Total a Pagar</span>
          <span className="text-2xl font-black text-gray-900 tracking-tight">
            {formatCurrency(finalTotal, currency)}
          </span>
        </div>
      </div>

      {/* --- CONFIRMACIÓN DE DATOS (Tu diseño original) --- */}
      <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm space-y-3">
         <div className="flex items-center gap-2 mb-2 text-gray-400 border-b border-gray-200 pb-2">
          <ShieldCheck size={16} />
          <span className="text-[10px] font-black uppercase tracking-widest">{shipping.wantsPickup ? 'Tus datos' : 'Datos de entrega'}</span>
          <button type="button" onClick={onEdit} className="ml-auto min-h-[44px] px-2 text-xs font-bold text-gray-700 underline">Cambiar</button>
        </div>

        <div className="flex items-start gap-3">
            <User size={16} className="text-gray-400 mt-0.5 shrink-0"/>
            <div>
                <p className="text-sm font-bold text-gray-900">{customerData.name}</p>
                <p className="text-xs text-gray-500">{customerData.email}</p>
                <p className="text-xs text-gray-500">{customerData.phone}</p>
            </div>
        </div>

        <div className="flex items-start gap-3">
            <MapPin size={16} className="text-gray-400 mt-0.5 shrink-0"/>
            <div>
                {shipping.wantsPickup ? (
                  <p className="text-xs text-gray-600 font-medium">Recoges en: {dbConfig.pickup_config?.address}</p>
                ) : (<>
                <p className="text-xs text-gray-600 font-medium">
                    {customerData.billing_address.street} {customerData.billing_address.number_ext}
                    {customerData.billing_address.number_int ? ` Int ${customerData.billing_address.number_int}` : ''}
                </p>
                <p className="text-xs text-gray-500">
                    {customerData.billing_address.neighborhood}, {customerData.billing_address.postal_code}
                </p>
                <p className="text-xs text-gray-500">
                    {customerData.billing_address.city}, {customerData.billing_address.state}, {customerData.billing_address.country}
                </p>
                </>)}
            </div>
        </div>
      </div>

      {/* --- FORMULARIO DE PAGO: PayPal --- */}
      {paymentData?.ppOrderId && (
        <PayPalPaymentForm
          ppOrderId={paymentData.ppOrderId}
          currency={currency}
          clientId={dbConfig.payment_public_keys?.paypal_client_id}
        />
      )}
    </div>
  );
};