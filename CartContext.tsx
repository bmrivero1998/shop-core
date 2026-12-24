import { lineShipsFree, lineShipsOwn } from './utils/checkoutTotals';
import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import './shop.css';
import { parseImages } from './utils/format';
import type { BundleSelection } from './utils/bundle';

// --- TIPOS ---
export interface CartItem {
  uuid: string;
  name: string;
  price: number; // En centavos
  currency: string; // 'mxn', 'usd', etc.
  image: string;
  quantity: number;
  sku?: string;
  category_id?: string;
  /** Peso por pieza en gramos (para tarifas de envío por peso). */
  weight_grams?: number | null;
  /** false = no se envía (boletos, accesos, descargas). Si falta, se envía. */
  requires_shipping?: boolean;
  /** true = el negocio absorbe el envío de este producto. */
  free_shipping?: boolean;
  /** Con envío gratis: la tienda lo manda por su cuenta (no se cotiza). */
  own_shipping?: boolean;
  selectedVariant?: {
  uuid: string;
  variant_name: string;
};
  /** Solo combos: la talla elegida para cada pieza. */
  bundleSelections?: BundleSelection[];
}

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: {
  uuid: string;
  name: string;
  price: number;
  currency: string;
  images?: string;
  image?: string;
  quantity?: number;
  sku?: string;
  category_id?: string;
  weight_grams?: number | null;
  requires_shipping?: boolean | number | null;
  free_shipping_by?: string | null;
  selectedVariant?: {
    uuid: string;
    variant_name: string;
    price_override?: number;
  };
  bundleSelections?: BundleSelection[];
}) => void;

removeFromCart: (uuid: string, variantUuid?: string) => void;

updateQuantity: (uuid: string, delta: number, variantUuid?: string) => void;

  clearCart: () => void;
  /** Reemplaza el carrito completo (lo usa el refresco de precios del checkout). */
  replaceCart: (items: CartItem[]) => void;
  cartTotal: number;
  cartCurrency: string;
  totalItems: number; 
  isOpen: boolean;
  setIsOpen: (v: boolean) => void;
}

// --- ESTADO DEL TOAST ---
type ToastState = { show: boolean; message: string; type: 'success' | 'error' };

const CART_KEY = 'metritrak_cart';

function readSavedCart(): CartItem[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Se lee de localStorage ANTES del primer render. Antes se cargaba en un efecto y
  // el efecto de guardado escribía `[]` primero: con StrictMode (o un render doble)
  // el carrito guardado se perdía al recargar.
  const [cart, setCart] = useState<CartItem[]>(readSavedCart);
  const [cartCurrency, setCartCurrency] = useState<string>(() => readSavedCart()[0]?.currency || 'mxn');
  const [isOpen, setIsOpen] = useState(false);
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', type: 'success' });
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Guardar ante cambios (el estado inicial ya viene cargado, no pisa nada)
  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* modo privado */ }
    if (cart.length > 0) setCartCurrency(cart[0].currency || 'mxn');
  }, [cart]);

  // Helper para notificaciones tipo Toast
  const showNotification = (message: string, type: 'success' | 'error') => {
    setToast({ show: true, message, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000);
  };

  // --- LÓGICA DE AGREGAR (EL GUARDIÁN) ---
const addToCart = (product: any) => {
  const newCurrency = (product.currency || 'mxn').toLowerCase();
  const qtyToAdd = product.quantity || 1;
  const variant = product.selectedVariant;

  setCart(prev => {
    const existingIndex = prev.findIndex(item => {
      const sameId = item.uuid === product.uuid;
      const sameVariant =
        (item.selectedVariant?.uuid || null) ===
        (variant?.uuid || null);

      return sameId && sameVariant;
    });

    if (existingIndex !== -1) {
      const newCart = [...prev];
      newCart[existingIndex] = {
        ...newCart[existingIndex],
        quantity: newCart[existingIndex].quantity + qtyToAdd
      };
      return newCart;
    }

    return [
      ...prev,
      {
        uuid: product.uuid,
        name: product.name,
        price: product.price,
        currency: newCurrency,
        image: parseImages(product.images)[0] || product.image || '',
        quantity: qtyToAdd,
        sku: product.sku,
        category_id: product.category_id,
        weight_grams: product.weight_grams ?? null,
        requires_shipping: !(product.requires_shipping === false || product.requires_shipping === 0),
        free_shipping: lineShipsFree(product),
        own_shipping: lineShipsOwn(product),
        selectedVariant: variant
          ? {
              uuid: variant.uuid,
              variant_name: variant.variant_name
            }
          : undefined,
        ...(Array.isArray(product.bundleSelections) ? { bundleSelections: product.bundleSelections } : {})
      }
    ];
  });

  showNotification('Agregado al carrito', 'success');
};


 const removeFromCart = (uuid: string, variantUuid?: string) => {
  setCart(prev =>
    prev.filter(item =>
      !(
        item.uuid === uuid &&
        (item.selectedVariant?.uuid || null) === (variantUuid || null)
      )
    )
  );
};


const updateQuantity = (uuid: string, delta: number, variantUuid?: string) => {
  setCart(prev =>
    prev.map(item => {
      const sameProduct = item.uuid === uuid;
      const sameVariant =
        (item.selectedVariant?.uuid || null) === (variantUuid || null);

      if (sameProduct && sameVariant) {
        const newQty = item.quantity + delta;
        return newQty > 0 ? { ...item, quantity: newQty } : item;
      }

      return item;
    })
  );
};


  const replaceCart = (items: CartItem[]) => setCart(items);

  const clearCart = () => {
    setCart([]);
    try { localStorage.removeItem(CART_KEY); } catch { /* noop */ }
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider value={{
      cart,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      replaceCart,
      cartTotal,
      cartCurrency,
      totalItems,
      isOpen,
      setIsOpen
    }}>
      {children}

      {/* AVISO: vive en su propia capa, por encima del cajón del carrito */}
      <div className="lm-toast" data-show={toast.show} role="status" aria-live="polite">
        <div className={`lm-toast__box ${toast.type === 'error' ? 'lm-toast__box--error' : ''}`}>
          {toast.type === 'error' ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
          <span>{toast.message}</span>
          <button className="lm-icon-btn" style={{ width: 28, height: 28 }} aria-label="Cerrar aviso" onClick={() => setToast(prev => ({ ...prev, show: false }))}>
            <X size={16} />
          </button>
        </div>
      </div>
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart debe usarse dentro de un CartProvider');
  return context;
};