import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { useCart } from './CartContext';
import { CartModal } from './CartModal';
import { STORE_CONFIG } from './config';
import { 
  Search, 
  ShoppingCart, 
  X, 
  ChevronLeft, 
  ChevronRight, 
  Minus, 
  Plus,
  ShoppingBag,
  Info,
  Filter,
  ChevronDown,
  Loader2
} from 'lucide-react';
import { ALL_CATEGORIES, type Category } from './data/category';
import {
  bundleComplete,
  bundleLabel,
  bundleSavings,
  bundleVariantUuid,
  isBundleProduct,
  isVariantAvailable,
  toSelections,
  type BundleItem
} from './utils/bundle';

// --- CONSTANTES DE TEMA ---
const { colors, ui } = STORE_CONFIG.theme;

const theme = {
  bg:        { backgroundColor: STORE_CONFIG.theme.colors.background },
  primary:   { color: STORE_CONFIG.theme.colors.primary },
  accent:    { color: STORE_CONFIG.theme.colors.accent },
  accentBg:  { backgroundColor: STORE_CONFIG.theme.colors.accent },
  primaryBg: { backgroundColor: STORE_CONFIG.theme.colors.primary },
} as const;

// --- TIPOS ---
export interface Variants {
    uuid:           string;
    product_uuid:   string;
    variant_name:   string;
    price_override: number;
    is_available:   boolean;
    created_at:     Date;
    updated_at:     Date;
    is_deleted:     number;
}

type Product = {
  uuid: string;
  name: string;
  sku?: string;
  price: number;
  currency: string;
  images?: string;
  is_active: boolean;
  category_id?: string;
  description?: string;
  variants?: Variants[];
  // Combos (paquetes): el cliente elige la talla de cada pieza.
  is_bundle?: boolean;
  bundle_items?: BundleItem[];
  compare_at_price?: number;
  bundle_available?: boolean;
};

const money = (cents: number) => `$${((Number(cents) || 0) / 100).toFixed(2)}`;

// --- MODAL DE DETALLE ---
// --- MODAL DE DETALLE ---
const ProductModal = ({
  product,
  isOpen,
  onClose
}: {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}) => {
  const { addToCart, cart, cartCurrency } = useCart();

  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [qty, setQty] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<Variants | null>(null);
  /** Combos: talla elegida por pieza (slot_id → uuid de la talla). */
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});
  const [showPick, setShowPick] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setQty(1);
      setCurrentImageIndex(0);
      setSelectedVariant(null);
      setChosen({});
      setShowPick(false);
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const images = product.images
    ? product.images.split(',').filter(Boolean)
    : [];

  const mainImage =
    images[currentImageIndex] ||
    'https://via.placeholder.com/600x600?text=Sin+Imagen';

  const category = ALL_CATEGORIES.find(
    (c) => c.id === product.category_id
  );

  const isFashion = category?.group === 'Moda y Accesorios';

  // Combo: una talla por pieza; no usa las variantes normales.
  const isBundle = isBundleProduct(product);
  const bundleItems: BundleItem[] = isBundle ? product.bundle_items! : [];
  const bundleSoldOut = isBundle && product.bundle_available === false;
  const savings = isBundle ? bundleSavings(product) : 0;
  const bundleMissing = isBundle && !bundleComplete(bundleItems, chosen);

  // 🔥 Variantes reales del backend
  const availableVariants: Variants[] = isBundle ? [] :
    product.variants?.filter(
      (v) => v.is_available && !v.is_deleted
    ) || [];

  const hasVariants = availableVariants.length > 0;

  const isAllSelected =
    !hasVariants || selectedVariant !== null;

  const currencyMismatch =
    cart.length > 0 &&
    cartCurrency.toLowerCase() !==
      product.currency.toLowerCase();

  // 🔥 Precio dinámico con override
  const finalPrice =
    selectedVariant &&
    selectedVariant.price_override > 0
      ? selectedVariant.price_override
      : product.price;

  const handleAddToCart = () => {
    if (isBundle) {
      if (bundleSoldOut) return;
      // Sin talla en alguna pieza no se agrega: se marca qué falta.
      if (bundleMissing) {
        setShowPick(true);
        document.getElementById('hd-bundle')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const selections = toSelections(bundleItems, chosen);
      addToCart({
        ...product,
        quantity: qty,
        price: product.price,
        bundleSelections: selections,
        // Variante sintética: el carrito junta/separa combos por sus tallas.
        selectedVariant: { uuid: bundleVariantUuid(selections), variant_name: bundleLabel(bundleItems, selections) }
      });
      onClose();
      return;
    }

    addToCart({
      ...product,
      quantity: qty,
      selectedVariant: selectedVariant || undefined,
      price: finalPrice
    });

    onClose();
  };

  const addDisabled = currencyMismatch || !isAllSelected || bundleSoldOut;

  return (
    <div className="fixed inset-0 z-[200] flex items-end md:items-center justify-center md:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="bg-white w-full h-[92vh] md:h-auto md:max-h-[90vh] rounded-t-[2rem] md:rounded-[2rem] md:max-w-4xl shadow-2xl flex flex-col md:flex-row relative overflow-hidden"
        style={{ borderRadius: ui.borderRadius }}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 bg-white/80 hover:bg-white text-black p-2 rounded-full transition-all shadow-sm backdrop-blur-sm"
        >
          <X size={20} />
        </button>

        {/* IMAGEN */}
        <div className="w-full h-[38vw] min-h-[200px] max-h-[280px] md:w-[45%] md:h-auto md:max-h-none bg-gray-50 flex items-center justify-center p-4 md:p-6 relative shrink-0">
          <div className="relative w-full h-full flex items-center justify-center">
            <img
              src={mainImage}
              alt={product.name}
              className="max-w-full max-h-full object-contain drop-shadow-xl mix-blend-multiply"
            />

            {images.length > 1 && (
              <>
                <button
                  onClick={() =>
                    setCurrentImageIndex((i) =>
                      i === 0 ? images.length - 1 : i - 1
                    )
                  }
                  className="absolute left-0 bg-white/90 p-2 rounded-full shadow-lg hover:scale-110 transition"
                >
                  <ChevronLeft size={20}  style={theme.accent} />
                </button>

                <button
                  onClick={() =>
                    setCurrentImageIndex((i) =>
                      i === images.length - 1 ? 0 : i + 1
                    )
                  }
                  className="absolute right-0 bg-white/90 p-2 rounded-full shadow-lg hover:scale-110 transition"
                >
                  <ChevronRight size={20}  style={theme.accent} />
                </button>
              </>
            )}
          </div>
        </div>

        {/* INFO */}
        <div className="w-full flex-1 md:w-[55%] flex flex-col bg-white overflow-hidden min-h-0">
          <div className="flex-1 overflow-y-auto p-5 md:p-8">
            <span className="text-xs font-black uppercase tracking-[0.2em]" style={theme.primary}>
              {isBundle ? 'Combo' : category?.name || 'General'}
            </span>

            <h2
              className="text-2xl md:text-3xl font-black uppercase italic tracking-tighter mb-3 mt-2 leading-none"
              style={{ fontFamily: ui.fontFamily, ...theme.primary }}
            >
              {product.name}
            </h2>

            <div className="flex items-baseline gap-2 mb-5 pb-5 border-b border-gray-100">
              <span
                className="text-3xl md:text-4xl font-black"
                style={theme.accent}
              >
                ${(finalPrice / 100).toFixed(2)}
              </span>
              <span className="text-xs font-bold uppercase" style={theme.primary}>
                {product.currency}
              </span>
              {savings > 0 && (
                <>
                  <s className="text-sm font-bold text-gray-400">{money(product.compare_at_price!)}</s>
                  <span className="text-[10px] font-black uppercase tracking-widest px-2 py-1 rounded-md text-white self-center" style={theme.accentBg}>
                    Ahorras {money(savings)}
                  </span>
                </>
              )}
            </div>

            {/* COMBO: una talla por cada pieza */}
            {isBundle && (
              <div id="hd-bundle" className="mb-5">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <p className="text-[10px] font-black uppercase tracking-widest" style={{ ...theme.primary, margin: 0 }}>
                    Arma tu combo
                  </p>
                  {showPick && bundleMissing && (
                    <p role="alert" className="text-[10px] font-black uppercase tracking-widest text-red-600" style={{ margin: 0 }}>
                      Elige la talla de cada pieza
                    </p>
                  )}
                </div>
                <ol className="space-y-3" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {bundleItems.map((item, idx) => {
                    const needs = item.variants.length > 0;
                    const missing = showPick && needs && !chosen[item.slot_id];
                    return (
                      <li
                        key={item.slot_id}
                        className={`p-3 rounded-xl border-2 ${missing ? 'border-red-300 bg-red-50' : 'border-gray-100 bg-gray-50'}`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-tight" style={{ ...theme.primary, margin: 0 }}>
                            <span style={theme.accent}>{idx + 1}.</span> {item.name}
                          </p>
                          {!needs && (
                            <span className="text-[9px] font-black uppercase tracking-widest bg-white border border-gray-200 text-gray-500 px-2 py-0.5 rounded">
                              Incluido
                            </span>
                          )}
                        </div>
                        {needs && (
                          <div className="flex flex-wrap gap-2 mt-2" role="radiogroup" aria-label={`Talla de ${item.name}`}>
                            {item.variants.map((v) => {
                              const ok = isVariantAvailable(v);
                              const active = chosen[item.slot_id] === v.uuid;
                              return (
                                <button
                                  key={v.uuid}
                                  type="button"
                                  role="radio"
                                  aria-checked={active}
                                  disabled={!ok}
                                  title={ok ? undefined : 'Agotado'}
                                  onClick={() => setChosen((c) => ({ ...c, [item.slot_id]: v.uuid }))}
                                  className={`px-3 py-1.5 text-xs font-bold border-2 rounded-xl transition ${
                                    !ok
                                      ? 'bg-white border-gray-100 text-gray-300 line-through cursor-not-allowed'
                                      : active
                                        ? 'text-white border-black bg-black'
                                        : 'bg-white border-gray-100 hover:border-gray-300'
                                  }`}
                                  style={ok && !active ? theme.primary : undefined}
                                >
                                  {v.variant_name}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}

            {/* 🔥 VARIANTES SIMPLES */}
            {hasVariants && (
              <div className="space-y-3 mb-5">
                <p className="text-[10px] font-black uppercase mb-2 tracking-widest" style={theme.primary}>
                  Variante
                </p>

                <div className="flex flex-wrap gap-2">
                  {availableVariants.map((variant) => (
                    <button
                      key={variant.uuid}
                      onClick={() =>
                        setSelectedVariant(variant)
                      }
                      className={`px-4 py-2 text-xs font-bold border-2 rounded-xl transition ${
                        selectedVariant?.uuid ===
                        variant.uuid
                          ? 'text-white border-black bg-black'
                          : 'bg-white border-gray-100 hover:border-gray-300'
                      }`}
                      style={selectedVariant?.uuid === variant.uuid ? undefined : theme.primary}
                    >
                      {variant.variant_name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isFashion && (
              <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded-r-xl mb-5 flex gap-3">
                <Info className="text-amber-500 w-5 h-5 flex-shrink-0" />
                <p className="text-xs text-amber-900 font-bold leading-relaxed">
                  Importante: Confirmaremos tu talla exacta por WhatsApp al finalizar el pedido.
                </p>
              </div>
            )}

            {product.description && (
              <div className="prose prose-sm text-sm leading-relaxed">
                <p style={theme.primary}>{product.description}</p>
              </div>
            )}
          </div>

          {/* CONTROLES */}
          <div className="p-5 md:p-6 border-t bg-white z-10 space-y-3 shadow-[0_-5px_20px_rgba(0,0,0,0.05)]">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs uppercase tracking-widest" style={theme.primary}>
                Cantidad
              </span>

              <div className="flex items-center bg-gray-100 rounded-xl p-1">
                <button
                  onClick={() =>
                    setQty(Math.max(1, qty - 1))
                  }
                  className="p-2.5 hover:bg-white rounded-lg transition shadow-sm"
                >
                  <Minus size={14} style={theme.accent} />
                </button>

                <span className="w-10 text-center font-black text-sm" style={theme.primary}>
                  {qty}
                </span>

                <button
                  onClick={() =>
                    setQty(qty + 1)
                  }
                  className="p-2.5 hover:bg-white rounded-lg transition shadow-sm"
                >
                  <Plus size={14} style={theme.accent} />
                </button>
              </div>
            </div>

            <button
              disabled={addDisabled}
              id={`btn_tracking_addtocart_${product.uuid}`}
              onClick={handleAddToCart}
              className={`w-full py-4 rounded-2xl font-black text-sm uppercase tracking-widest transition flex items-center justify-center gap-3 shadow-xl hover:scale-[1.02] active:scale-[0.98] ${
                addDisabled || bundleMissing
                  ? 'bg-gray-100 text-gray-400 shadow-none'
                  : 'text-white'
              } ${addDisabled ? 'cursor-not-allowed' : ''}`}
              style={
                addDisabled || bundleMissing
                  ? undefined
                  : theme.accentBg
              }
            >
              <ShoppingBag size={18} />
              {bundleSoldOut
                ? STORE_CONFIG.text.outOfStock
                : bundleMissing
                  ? 'Elige las tallas'
                  : hasVariants && !selectedVariant
                    ? 'Selecciona una variante'
                    : STORE_CONFIG.text.addToCart}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};


// --- TARJETA DE PRODUCTO ---
const ProductCard = ({ product, onOpen }: { product: Product, onOpen: (p: Product) => void }) => {
  const mainImg = product.images?.split(',')[0] || 'https://via.placeholder.com/400';
  // Un combo nunca se agrega directo: la tarjeta abre el detalle para elegir tallas.
  const isBundle = isBundleProduct(product);
  const soldOut = isBundle && product.bundle_available === false;
  const savings = isBundle ? bundleSavings(product) : 0;
  
  return (
    <div 
        id={`btn_tracking_product_${product.uuid}`}
        onClick={() => onOpen(product)} 
        className="group bg-white overflow-hidden cursor-pointer border border-transparent hover:border-gray-200 hover:shadow-2xl hover:shadow-black/5 transition-all duration-300 flex flex-col h-full relative"
        style={{ borderRadius: ui.borderRadius }}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-gray-100">
        {isBundle ? (
          <span
            className={`absolute top-3 left-3 px-2 py-1 text-[9px] font-black uppercase tracking-widest z-10 rounded-md shadow-sm text-white ${soldOut ? 'bg-gray-500' : ''}`}
            style={soldOut ? undefined : theme.accentBg}
          >
            {soldOut ? STORE_CONFIG.text.outOfStock : 'Combo'}
          </span>
        ) : (
        <span className="absolute top-3 left-3 bg-white/90 backdrop-blur-sm px-2 py-1 text-[9px] font-black uppercase tracking-widest z-10 rounded-md shadow-sm" style={theme.primary}>
            {ALL_CATEGORIES.find(c => c.id === product.category_id)?.name || 'General'}
        </span>
        )}
        <img src={mainImg} alt={product.name} className="w-full h-full object-cover transform group-hover:scale-110 transition-transform duration-700" />
        
        {/* Quick Add Overlay (Desktop) */}
        <div className="absolute inset-x-0 bottom-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 hidden md:block">
            <button className="w-full bg-black text-white py-3 rounded-xl font-bold text-xs uppercase tracking-widest shadow-lg">
                {isBundle && !soldOut ? 'Armar combo' : 'Ver Detalles'}
            </button>
        </div>
      </div>

      <div className="p-4 flex flex-col flex-grow">
        <h3 className="font-bold text-sm uppercase tracking-tight leading-snug line-clamp-2 mb-3 transition-colors" style={theme.primary}>
            {product.name}
        </h3>
        {savings > 0 && (
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ ...theme.accent, margin: '0 0 0.5rem' }}>
            Ahorras {money(savings)}{' '}
            <s className="text-gray-400 font-bold">{money(product.compare_at_price!)}</s>
          </p>
        )}
        <div className="mt-auto flex items-center justify-between border-t border-gray-50 pt-3">
          <span className="font-black text-lg" style={theme.accent}>${(product.price/100).toFixed(2)}</span>
          <span className="text-[10px] font-bold bg-gray-100 px-2 py-1 rounded uppercase" style={theme.primary}>{product.currency}</span>
        </div>
      </div>
    </div>
  );
};

// --- PÁGINA PRINCIPAL ---
export const StorePage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedProd, setSelectedProd] = useState<Product | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { setIsOpen, totalItems } = useCart();

  useEffect(() => {
    setLoading(true);
    axios.get(`${STORE_CONFIG.API_URL}/products/${STORE_CONFIG.PROJECT_UUID}`)
      .then(res => setProducts(Array.isArray(res.data) ? res.data : (res.data.data || [])))
      .catch(err => console.error("Error API", err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchCat = selectedCat === 'all' || p.category_id === selectedCat;
      const matchSearch = p.name.toLowerCase().includes(search.toLowerCase());
      return matchCat && matchSearch && p.is_active;
    });
  }, [products, selectedCat, search]);

  const handleOpen = (p: Product) => {
    setSelectedProd(p);
    setIsModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] font-sans pb-24 relative" style={theme.bg}> 
      
      {/* 1. TOP HEADER (Nombre Tienda) */}
      <nav 
        className="bg-white/80 backdrop-blur-xl border-b sticky top-0 px-4 md:px-8 h-16 flex items-center justify-between"
        style={{ borderColor: 'rgba(0,0,0,0.05)' }}
      >
        <h1 className="font-black text-xl tracking-tighter italic uppercase" style={theme.accent}>
          {STORE_CONFIG.storeName}
        </h1>
      </nav>

      {/* 2. BARRA DE HERRAMIENTAS STICKY (Search + Filtros) */}
      <div
        className="bg-white/95 backdrop-blur-md border-b sticky top-16 z-[30] px-4 py-3 shadow-sm transition-all"
        // Si la barra de anuncio está visible, la barra de búsqueda se recorre debajo de ella.
        style={{ top: 'calc(4rem + var(--lm-ann-h, 0px))' }}
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-3 items-center justify-between">
          
          {/* Input Búsqueda */}
          <div className="relative w-full md:max-w-md group">
  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-black transition-colors" size={16} />
  <input 
    type="text" 
    placeholder="Buscar producto..." 
    value={search}
    onChange={e => setSearch(e.target.value)}
    className="w-full bg-gray-100 hover:bg-gray-50 focus:bg-white border-2 border-transparent rounded-xl pl-10 pr-4 py-2.5 text-sm font-medium transition-all outline-none text-black"
    style={{ '--tw-border-opacity': '1' } as React.CSSProperties}
    onFocus={e => e.currentTarget.style.borderColor = colors.accent}
    onBlur={e => e.currentTarget.style.borderColor = 'transparent'}
  />
</div>

          {/* Selector de Categorías (Estilo Custom) */}
          <div className="relative w-full md:w-64 shrink-0">
             <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                <Filter size={14} />
             </div>
             <select
                value={selectedCat}
                onChange={(e) => setSelectedCat(e.target.value)}
                className="w-full appearance-none bg-white border border-gray-200 hover:border-gray-300 rounded-xl pl-9 pr-10 py-2.5 text-xs font-bold uppercase tracking-wide cursor-pointer focus:ring-2 focus:ring-black/5 focus:border-black transition-all outline-none text-black shadow-sm"
             >
                <option value="all">Todas las Categorías</option>
                {ALL_CATEGORIES.map((c: Category) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
             </select>
             <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                <ChevronDown size={14} />
             </div>
          </div>

        </div>
      </div>

      {/* 3. GRID DE PRODUCTOS */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {[1,2,3,4,5,6,7,8].map(i => (
                <div key={i} className="aspect-[4/5] bg-gray-200 rounded-2xl animate-pulse"/>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 opacity-40">
            <ShoppingBag className="text-gray-400 mb-4" size={64} strokeWidth={1} />
            <h3 className="text-lg font-black uppercase tracking-widest" style={theme.primary}>Sin resultados</h3>
            <p className="text-sm mt-2" style={theme.primary}>Intenta ajustar tu búsqueda o categoría.</p>
            <button onClick={() => { setSearch(''); setSelectedCat('all'); }} className="mt-6 text-xs font-bold underline" style={theme.primary}>Limpiar filtros</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-8">
            {filtered.map(p => <ProductCard key={p.uuid} product={p} onOpen={handleOpen} />)}
          </div>
        )}
      </main>

      {/* 4. BOTÓN FLOTANTE DEL CARRITO */}
      <button 
        id="btn_tracking_cart_open"
        onClick={() => setIsOpen(true)} 
        className="fixed bottom-8 right-8 z-[30] text-white w-16 h-16 rounded-[20px] shadow-2xl shadow-black/20 hover:scale-110 active:scale-95 transition-all flex items-center justify-center border-4 border-white group"
        style={theme.accentBg}
      >
        <ShoppingCart size={26} className="group-hover:rotate-12 transition-transform" />
        {totalItems > 0 && (
          <span className="absolute -top-2 -right-2 bg-black text-white text-[10px] font-black w-6 h-6 flex items-center justify-center rounded-full border-2 border-white shadow-sm">
            {totalItems}
          </span>
        )}
      </button>

      {/* MODALES */}
      <ProductModal 
        product={selectedProd} 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
      />
      
      <CartModal />
    </div>
  );
};