import { useState, useEffect, useRef } from 'react';
import { useCart } from '../CartContext';
import { STORE_CONFIG } from '../config';

// --- TIPOS ---
export interface AddressData {
  street: string;
  number_ext: string;
  number_int?: string;
  neighborhood: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  references?: string;
}

export interface CustomerData {
  name: string;
  email: string;
  phone: string;
  tax_id?: string;
  billing_address: AddressData;
  shipping_address?: AddressData;
  company_name?: string;
  business_type?: 'individual' | 'company';
}

export const useCheckout = () => {
  const { cart, cartTotal, cartCurrency } = useCart();
  const [loading, setLoading] = useState(false);
  
  // Control de Pasos: 'address' (Datos) -> 'payment' (Stripe)
  // El paso 'country' se omite porque la tienda tiene un país fijo en la config
  
  const [step, setStep] = useState<'country' | 'address' | 'payment'>('country');
  
  const [isShippingAvailable, setIsShippingAvailable] = useState<boolean>(true);
  const [shippingSameAsBilling, setShippingSameAsBilling] = useState(true);

  // Entrega: 'ship' (a domicilio) o 'pickup' (recoger en tienda) cuando el negocio ofrece ambas,
  // y la opción de envío elegida (tarifa de zona o paquetería). El backend recalcula el costo con ese id.
  const [deliveryMethod, setDeliveryMethod] = useState<'ship' | 'pickup'>('ship');
  const [shippingOptionId, setShippingOptionId] = useState<string>('');
  // Seguro de envío opcional (solo si el negocio lo ofrece).
  const [insuranceOptIn, setInsuranceOptIn] = useState(false);
  
  // 2. PAÍS SELECCIONADO
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  
  // Autocompletado de Colonias (API)
  const [colonias, setColonias] = useState<Array<{placeName: string, state: string}>>([]);
  const [isLoadingColonias, setIsLoadingColonias] = useState(false);
  
  // Debounce para API de CP
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Inicialización de Datos del Cliente
  const [customerData, setCustomerData] = useState<CustomerData>({
    name: '',
    email: '',
    phone: '',
    tax_id: '',
    billing_address: {
      street: '',
      number_ext: '',
      number_int: '',
      neighborhood: '',
      city: '',
      state: '',
      postal_code: '',
      country: '', // Fijo desde config
      references: ''
    },
    company_name: '',
    business_type: 'individual'
  });

  // --- LÓGICA DE VALIDACIÓN GEOGRÁFICA ---
  
  const checkShippingAvailability = (postalCode?: string): boolean => {
    const { allowedZipCodes } = STORE_CONFIG.location;

    // 1. Si no hay restricciones, vendemos a todo el país
    if (!allowedZipCodes || allowedZipCodes.length === 0) return true;

    // 2. Si hay restricciones y no hay CP, esperamos
    if (!postalCode || postalCode.length < 4) return false;

    // 3. Validar contra lista blanca
    return allowedZipCodes.includes(postalCode);
  };

  // --- COTIZACIÓN POR WHATSAPP (FALLBACK) ---
  
  const handleWhatsAppQuote = () => {
    const cp = customerData.billing_address.postal_code || 'N/A';
    const itemsList = cart.map(i => `- ${i.name} (x${i.quantity})`).join('\n');
    const totalFmt = (cartTotal / 100).toFixed(2);
    
    const mensaje = `Hola, quiero cotizar un pedido especial:\n\n` +
                    `📍 CP Destino: ${cp}\n` +
                    `💰 Total Carrito: $${totalFmt} ${cartCurrency.toUpperCase()}\n\n` +
                    `📦 Productos:\n${itemsList}\n\n` +
                    `Quedo pendiente del costo de envío.`;

    window.open(`https://wa.me/${STORE_CONFIG.fullWhatsApp}?text=${encodeURIComponent(mensaje)}`, '_blank');
  };

  // --- CÓDIGOS POSTALES (catálogo de Envia vía metritrak-workers) ---
  // Es el mismo catálogo con el que la paquetería cotiza: estado y ciudad salen de aquí,
  // así que lo que ve el comprador es exactamente lo que se manda a cotizar.

  const buscarColonias = async (postalCode: string) => {
    const country = (selectedCountry || STORE_CONFIG.location?.defaultCountry || 'MX').toUpperCase();
    if (!postalCode || postalCode.length < 4) {
      setColonias([]);
      return;
    }

    setIsLoadingColonias(true);
    try {
      const url = `${STORE_CONFIG.API_URL}/shipping/geo/postal/${encodeURIComponent(country)}/${encodeURIComponent(postalCode)}`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('CP no encontrado');
      const json = await response.json();
      const info = json?.data as { state_name: string; city: string; suburbs: string[] } | undefined;
      if (!info) throw new Error('CP no encontrado');

      const list = (info.suburbs.length ? info.suburbs : [info.city]).map((placeName) => ({ placeName, state: info.state_name }));
      setColonias(list);

      setCustomerData(prev => ({
        ...prev,
        billing_address: {
          ...prev.billing_address,
          // Colonia: se conserva si ya era una de la lista; si solo hay una, se elige sola.
          neighborhood: list.some(c => c.placeName === prev.billing_address.neighborhood)
            ? prev.billing_address.neighborhood
            : list.length === 1 ? list[0].placeName : '',
          city: info.city,
          state: info.state_name,
          postal_code: postalCode,
          country,
        }
      }));

      setIsShippingAvailable(checkShippingAvailability(postalCode));
    } catch (error) {
      console.warn('No encontramos el código postal', error);
      setColonias([]);
      // Si el catálogo no responde, se permite escribir a mano; la zona se sigue validando.
      setIsShippingAvailable(checkShippingAvailability(postalCode));
    } finally {
      setIsLoadingColonias(false);
    }
  };

  // --- MANEJADORES DE INPUTS ---

  const handlePostalCodeChange = (postalCode: string) => {
    const cleanPostal = postalCode.replace(/[^0-9a-zA-Z]/g, '');
    
    setCustomerData(prev => ({
      ...prev,
      billing_address: { ...prev.billing_address, postal_code: cleanPostal, country: selectedCountry }
    }));
    
    // Debounce de 800ms para no saturar la API
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      buscarColonias(cleanPostal);
    }, 800);
  };

  const handleColoniaSelect = (colonia: {placeName: string, state: string}) => {
    setCustomerData(prev => ({
      ...prev,
      billing_address: {
        ...prev.billing_address,
        neighborhood: colonia.placeName,
        state: colonia.state,
        country: selectedCountry
      }
    }));
  };

  const updateBillingAddressField = (field: string, value: string) => {
    setCustomerData(prev => ({
      ...prev,
      billing_address: { ...prev.billing_address, [field]: value }
    }));
  };

  const updateCustomerData = (field: string, value: string) => {
    setCustomerData(prev => ({ ...prev, [field]: value }));
  };

  const handleShippingSameAsBillingChange = (checked: boolean) => {
    setShippingSameAsBilling(checked);
    if (checked) {
      setCustomerData(prev => {
        const { shipping_address, ...rest } = prev;
        return rest;
      });
    } else {
      setCustomerData(prev => ({
        ...prev,
        shipping_address: { ...prev.billing_address, country:selectedCountry }
      }));
    }
  };

  // Cleanup del debounce al desmontar
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  return {
    // Estado
    cart,
    cartTotal,
    cartCurrency,
    loading,
    setLoading,
    step, 
    setStep,
    selectedCountry,
    setSelectedCountry,
    isShippingAvailable,
    customerData,
    shippingSameAsBilling,
    deliveryMethod,
    setDeliveryMethod,
    shippingOptionId,
    setShippingOptionId,
    insuranceOptIn,
    setInsuranceOptIn,
    colonias,
    isLoadingColonias,

    
    // Acciones
    handleWhatsAppQuote,
    handlePostalCodeChange,
    handleColoniaSelect,
    updateBillingAddressField,
    updateCustomerData,
    handleShippingSameAsBillingChange,
  };
};