
/** Barra de anuncio (se edita en MetriTrak → Configuración de la tienda). */
export interface StoreAnnouncement {
  enabled?: boolean;
  message?: string;
  /** Mensaje final ya resuelto por el backend (escrito o automático de envío gratis). */
  resolved_message?: string;
  /** http(s) o una ruta de la tienda ("/store"). */
  link_url?: string;
  link_label?: string;
  /** Colores hex; vacío = los de la tienda. */
  background?: string;
  color?: string;
}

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
  /** Textos de la tienda; aquí viene la barra de anuncio. */
  text?: { announcement?: StoreAnnouncement; [key: string]: unknown } | null;
}

export interface CheckoutContext {
  selectedCountry: string | null;
  setSelectedCountry: (value: string) => void;
  setStep: React.Dispatch<React.SetStateAction<CheckoutStep>>;
  handleWhatsAppQuote: () => void;
  updateBillingAddressField: (field: string, value: string) => void;
}


export type CheckoutStep = 'country' | 'address' | 'payment';