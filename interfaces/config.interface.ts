
 export interface ProjectConfig {
  base_currency: string;
  shipping_local_cost: number;
  shipping_intl_cost: number;
  free_shipping_threshold: number;
  support_email: string;
  origin_country: string;
  /** Seguro de envío opcional (lo configura el negocio en MetriTrak). */
  insurance_enabled?: boolean | 0 | 1;
  insurance_percent?: number;
  /** Cómo entrega el negocio: solo envíos (default), solo recoger en tienda o ambos. */
  fulfillment_mode?: 'shipping' | 'pickup' | 'both';
  /** Tarifa plana de siempre o por zonas/peso/monto. */
  shipping_mode?: 'flat' | 'zones' | 'carriers';
  shipping_zones?: import('../utils/shippingZones').ShippingZone[];
  pickup_config?: import('../utils/shippingZones').PickupConfig | null;
}

export interface CheckoutContext {
  selectedCountry: string | null;
  setSelectedCountry: (value: string) => void;
  setStep: React.Dispatch<React.SetStateAction<CheckoutStep>>;
  handleWhatsAppQuote: () => void;
  updateBillingAddressField: (field: string, value: string) => void;
}


export type CheckoutStep = 'country' | 'address' | 'payment';