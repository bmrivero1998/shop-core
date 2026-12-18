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
  Loader2,
  AlertCircle
} from 'lucide-react';
import { ALL_CATEGORIES, type Category } from './data/category';
import { createPortal } from 'react-dom';
import { BundlePicker, BundleSavings } from './components/BundlePicker';
import {
  bundleItemsOf,
  bundleLabel,
  bundleSavings,
  bundleVariantUuid,
  isBundleProduct,
  missingSlots,
  toSelections,
} from './utils/bundle';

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
  /** Combos: piezas, precio de las piezas por separado y si queda alguno. */
  is_bundle?: boolean;
  bundle_items?: unknown[];
  compare_at_price?: number;
  bundle_available?: boolean;
};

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
  const [isImageZoomed, setIsImageZoomed] = useState(false);
  /** Combos: talla elegida por pieza (slot_id → uuid de la talla). */
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});
  const [showMissing, setShowMissing] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setQty(1);
      setCurrentImageIndex(0);
      setSelectedVariant(null);
      setChosen({});
      setShowMissing(false);
      setIsImageZoomed(false);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "auto";
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const images = product.images
    ? product.images.split(",").filter(Boolean)
    : [];

  const mainImage =
    images[currentImageIndex] ||
    "https://via.placeholder.com/600x600?text=Sin+Imagen";

  const category = ALL_CATEGORIES.find(
    (c) => c.id === product.category_id
  );

  const isBundle = isBundleProduct(product);
  const bundleItems = isBundle ? bundleItemsOf(product) : [];
  const bundleSoldOut = isBundle && product.bundle_available === false;
  const missing = isBundle ? missingSlots(bundleItems, chosen) : [];
  const savings = isBundle ? bundleSavings(product) : 0;

  // En los combos la talla se elige aquí mismo, por pieza: no aplica el aviso de WhatsApp.
  const isFashion = !isBundle && category?.group === "Moda y Accesorios";

  const availableVariants: Variants[] = isBundle
    ? []
    : product.variants?.filter(
        (v) => v.is_available && !v.is_deleted
      ) || [];

  const hasVariants = availableVariants.length > 0;

  const isAllSelected = !hasVariants || selectedVariant !== null;

  const currencyMismatch =
    cart.length > 0 &&
    cartCurrency.toLowerCase() !== product.currency.toLowerCase();

  const finalPrice =
    !isBundle && selectedVariant && selectedVariant.price_override > 0
      ? selectedVariant.price_override
      : product.price;

  const handleAddToCart = () => {
    if (isBundle) {
      if (bundleSoldOut) return;
      if (missing.length > 0) {
        setShowMissing(true);
        document.getElementById('shop-bundle-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const selections = toSelections(bundleItems, chosen);
      addToCart({
        ...product,
        quantity: qty,
        price: product.price,
        bundleSelections: selections,
        selectedVariant: { uuid: bundleVariantUuid(selections), variant_name: bundleLabel(bundleItems, selections) },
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

  const handleImageNavigation = (direction: 'prev' | 'next') => {
    if (direction === 'prev') {
      setCurrentImageIndex((i) => (i === 0 ? images.length - 1 : i - 1));
    } else {
      setCurrentImageIndex((i) => (i === images.length - 1 ? 0 : i + 1));
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-end md:items-center justify-center bg-black/70 backdrop-blur-sm animate-[shop-fade-in_0.2s_ease]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full h-[85vh] md:h-auto md:max-h-[90vh] md:max-w-5xl flex flex-col md:flex-row overflow-hidden relative bg-(--shop-surface) rounded-t-[clamp(16px,4vw,24px)] animate-[shop-slide-up_0.3s_ease] md:animate-[shop-slide-down-in_0.3s_ease]"
      >
        {/* CLOSE Button */}
        <button
          onClick={onClose}
          className="absolute top-3 right-3 md:top-4 md:right-4 z-20 p-2 rounded-full text-white bg-black/20 hover:bg-black/50 md:bg-transparent md:hover:bg-black/50 backdrop-blur-sm md:backdrop-blur-none transition-all duration-200"
        >
          <X size={20} strokeWidth={2.5} />
        </button>

        {/* IMAGE Section */}
        <div className="w-full md:w-1/2 relative flex items-center justify-center bg-(--shop-surface-2)">
          <div 
            className="relative w-full h-full flex items-center justify-center"
            onClick={() => setIsImageZoomed(!isImageZoomed)}
          >
            <img
              src={mainImage}
              alt={product.name}
              className={`w-full h-full md:max-h-[400px] object-contain transition-transform duration-300 cursor-zoom-in ${
                isImageZoomed ? 'scale-150' : 'scale-100'
              }`}
            />

            {/* Image Navigation */}
            {images.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleImageNavigation('prev');
                  }}
                  className="absolute left-2 md:left-3 p-2 md:p-2.5 rounded-full bg-black/30 backdrop-blur-sm text-white hover:bg-black/50  transition-all shadow-[0_4px_12px_rgba(0,0,0,0.2)]"
                >
                  <ChevronLeft size={18} strokeWidth={2.5} />
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleImageNavigation('next');
                  }}
                  className="absolute right-2 md:right-3 p-2 md:p-2.5 rounded-full bg-black/30 backdrop-blur-sm text-white hover:bg-black/50  transition-all shadow-[0_4px_12px_rgba(0,0,0,0.2)]"
                >
                  <ChevronRight size={18} strokeWidth={2.5} />
                </button>

                {/* Image Indicators */}
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {images.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentImageIndex(idx);
                      }}
                      className={`w-1.5 h-1.5 md:w-2 md:h-2 rounded-full transition-all ${
                        idx === currentImageIndex ? 'bg-(--shop-accent) scale-130' : 'bg-(--shop-surface)/60 scale-100'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* INFO Section - Scrollable en móvil */}
        <div className="w-full md:w-1/2 flex flex-col overflow-y-auto max-h-full">
          <div className="p-4 md:p-6 space-y-3 md:space-y-4">
            
            {/* HEADER */}
            <div>
              <span className="text-[10px] md:text-xs uppercase tracking-[0.15em] font-black text-(--shop-accent)">
                {isBundle ? "Combo" : category?.name || "Producto"}
              </span>

              <h2 className="font-bold mt-1 !font-(family-name:--shop-font) !text-(--shop-text) text-[clamp(1.25rem,5vw,1.5rem)] leading-7 md:leading-8">
                {product.name}
              </h2>

              <div className="text-lg md:text-xl font-bold mt-2 text-(--shop-accent)">
                ${(finalPrice / 100).toFixed(2)} {product.currency}
              </div>
              {isBundle && (
                <BundleSavings compareAt={product.compare_at_price} savings={savings} className="mt-1 text-xs md:text-sm" />
              )}
            </div>

            {/* Botón Agregar - ANTES de variantes (mobile-first) */}
            <button
              disabled={currencyMismatch || (isBundle ? bundleSoldOut : !isAllSelected)}
              onClick={handleAddToCart}
              className="w-full py-3 md:py-3.5 font-bold rounded-xl transition-all duration-200 bg-(--shop-accent) text-(--shop-on-accent) text-[clamp(0.875rem,3.5vw,1rem)] leading-5 md:leading-6 shadow-[0_4px_12px_rgba(0,0,0,0.15)] enabled:hover:scale-[1.02] disabled:opacity-50"
            >
              <span className="flex items-center justify-center gap-2">
                <ShoppingCart size={18} />
                {isBundle
                  ? bundleSoldOut
                    ? "Agotado"
                    : missing.length > 0
                      ? "Elige las tallas"
                      : "Agregar al carrito"
                  : hasVariants && !selectedVariant
                    ? "Elige variante"
                    : "Agregar al carrito"}
              </span>
            </button>

            {/* COMBO: una talla por pieza */}
            {isBundle && (
              <BundlePicker
                id="shop-bundle-picker"
                items={bundleItems}
                chosen={chosen}
                missing={showMissing ? missing.map((m) => m.slot_id) : []}
                onChoose={(slot, v) => setChosen((c) => ({ ...c, [slot]: v }))}
              />
            )}

            {/* VARIANTS */}
            {hasVariants && (
              <div>
                <p className="text-xs md:text-sm mb-2 font-medium text-(--shop-text)">
                  Selecciona una opción
                </p>
                <div className="flex flex-wrap gap-2">
                  {availableVariants.map((variant) => (
                    <button
                      key={variant.uuid}
                      onClick={() => setSelectedVariant(variant)}
                      className={`px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm rounded-lg transition-all duration-200 ${
                        selectedVariant?.uuid === variant.uuid
                          ? 'bg-(--shop-accent) text-(--shop-on-accent) border-0'
                          : 'bg-(--shop-text)/6 hover:bg-(--shop-text)/12 text-(--shop-text) border border-(--shop-text)/12'
                      }`}
                    >
                      {variant.variant_name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Quantity Selector */}
            <div className="flex justify-between items-center py-2 border-t border-b border-(--shop-text)/6">
              <span className="text-sm md:text-base font-medium text-(--shop-text)">
                Cantidad
              </span>

              <div className="flex items-center p-0.5 md:p-1 gap-0.5 md:gap-1 rounded-xl bg-(--shop-text)/3 border border-(--shop-text)/6">
                <button
                  onClick={() => setQty((prev) => Math.max(1, prev - 1))}
                  disabled={qty === 1}
                  className="w-8 h-8 md:w-9 md:h-9 flex items-center justify-center rounded-lg disabled:opacity-30 transition-colors text-(--shop-text) enabled:hover:bg-(--shop-text)/6"
                >
                  <Minus size={14} strokeWidth={2.5} />
                </button>

                <span className="w-8 md:w-10 text-center font-black text-sm md:text-base tabular-nums text-(--shop-text)">
                  {qty}
                </span>

                <button
                  onClick={() => setQty((prev) => prev + 1)}
                  className="w-8 h-8 md:w-9 md:h-9 flex items-center justify-center rounded-lg transition-colors text-(--shop-text) hover:bg-(--shop-text)/6"
                >
                  <Plus size={14} strokeWidth={2.5} />
                </button>
              </div>
            </div>

            {/* DESCRIPTION */}
            <div>
              <p className="text-xs md:text-sm uppercase mb-1 md:mb-2 font-bold text-(--shop-text)">
                Descripción
              </p>

              <div className="text-xs md:text-sm max-h-24 md:max-h-28 overflow-y-auto leading-relaxed text-(--shop-text)/80">
                {product.description || "Sin descripción disponible."}
              </div>
            </div>

            {isFashion && (
              <div className="text-[10px] md:text-xs p-2 md:p-3 rounded-lg flex items-start gap-2 bg-(--shop-accent)/8 text-(--shop-text) border border-(--shop-accent)/19">
                <Info size={14} className="flex-shrink-0 mt-0.5 text-(--shop-accent)" />
                <span>La talla se confirmará vía WhatsApp después de tu compra.</span>
              </div>
            )}

            {/* Currency mismatch warning */}
            {currencyMismatch && (
              <div className="text-[10px] md:text-xs p-2 md:p-3 rounded-lg flex items-start gap-2 bg-(--shop-danger)/10 text-(--shop-text) border border-(--shop-danger)/30">
                <AlertCircle size={14} className="flex-shrink-0 mt-0.5 text-(--shop-danger)" />
                <span>Tu carrito tiene productos en {cartCurrency}. Vacíalo para agregar este.</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};


// --- TARJETA DE PRODUCTO ---
const ProductCard = ({ product, onOpen }: { product: Product, onOpen: (p: Product) => void }) => {
  // ✅ Manejo correcto de imagen (igual que el bueno)
  let imageUrl = "";
  if (product.images) {
    try {
      const parsed = JSON.parse(product.images);
      imageUrl = Array.isArray(parsed) && parsed.length > 0 ? parsed[0] : product.images;
    } catch {
      imageUrl = product.images;
    }
  }

  const category = ALL_CATEGORIES.find(c => c.id === product.category_id);
  const isBundle = isBundleProduct(product);
  const soldOut = isBundle && product.bundle_available === false;
  const savings = isBundle ? bundleSavings(product) : 0;

  return (
    <div
      onClick={() => onOpen(product)}
      className="group cursor-pointer flex flex-col h-full overflow-hidden rounded-2xl transition-all duration-300 bg-(--shop-surface) border border-(--shop-line) hover:border-(--shop-accent)/50 hover:-translate-y-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.35)]"
    >
      {/* Imagen */}
      <div className="relative aspect-[4/5] overflow-hidden">
        
        {/* Categoría */}
        <span
          className={`absolute top-3 left-3 z-10 text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-md backdrop-blur-[6px] ${
            soldOut
              ? 'bg-(--shop-surface)/85 text-(--shop-subtle)'
              : isBundle
                ? 'bg-(--shop-accent) text-(--shop-on-accent)'
                : 'bg-(--shop-surface)/85 text-(--shop-text)'
          }`}
        >
          {soldOut ? 'Agotado' : isBundle ? 'Combo' : category?.name || 'General'}
        </span>

        {imageUrl ? (
          <img
            src={imageUrl}
            alt={product.name}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs opacity-50">
            SIN IMAGEN
          </div>
        )}

        {/* Overlay */}
        <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Botón */}
        <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-300 hidden md:block">
          <button
            onClick={(e) => {
              e.stopPropagation(); // 🔥 importante
              onOpen(product);
            }}
            className="w-full py-2 rounded-lg font-bold text-xs uppercase tracking-widest transition-all bg-(--shop-surface-2) text-(--shop-text)"
          >
            Ver detalles
          </button>
        </div>
      </div>

      {/* Info */}
      <div className="p-4 flex flex-col flex-grow">
        <h3 className="font-bold text-sm leading-snug line-clamp-2 mb-2 transition-colors !text-(--shop-text)">
          {product.name}
        </h3>

        {product.description && (
          <p className="text-xs mb-3 line-clamp-3 text-(--shop-text)/60">
            {product.description}
          </p>
        )}

        {/* Footer */}
        <div className="mt-auto pt-3 border-t flex items-center justify-between border-(--shop-text)/10">
          <span className="flex flex-col">
            <span className="font-bold text-lg text-(--shop-accent)">
              ${(product.price / 100).toFixed(2)}
            </span>
            {isBundle && <BundleSavings compareAt={product.compare_at_price} savings={savings} className="text-[10px] leading-tight" />}
          </span>

          {/* 🔥 lógica original respetada */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onOpen(product);
            }}
            className="text-[10px] font-bold px-3 py-1 rounded-md uppercase tracking-wide transition-all bg-(--shop-accent)/12 text-(--shop-accent)"
          >
            {soldOut ? 'Agotado' : isBundle ? 'Armar combo' : 'Comprar'}
          </button>
        </div>
      </div>
    </div>
  );
};

// --- SKELETON CARD ---
const SkeletonCard = () => (
  <div className="bg-(--shop-surface) overflow-hidden flex flex-col h-full rounded-[1.25rem]">
    <div className="aspect-[4/5] bg-gradient-to-br from-(--shop-surface-2) to-(--shop-line) animate-pulse relative overflow-hidden">
      <div className="absolute inset-0 -translate-x-full animate-[shop-shimmer_1.8s_infinite] bg-linear-to-r from-transparent via-(--shop-surface)/60 to-transparent" />
    </div>
    <div className="p-4 flex flex-col gap-3 flex-grow">
      <div className="h-3 bg-(--shop-surface-2) rounded-full animate-pulse w-3/4" />
      <div className="h-3 bg-(--shop-surface-2) rounded-full animate-pulse w-1/2" />
      <div className="mt-auto flex justify-between items-center pt-3 border-t border-(--shop-line)">
        <div className="h-5 bg-(--shop-surface-2) rounded-full animate-pulse w-16" />
        <div className="h-5 bg-(--shop-surface-2) rounded-full animate-pulse w-10" />
      </div>
    </div>
  </div>
);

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
    // --shop-offset-top: espacio para el navbar del sitio (el host puede fijarlo a 0 si su <main> ya lo deja)
    <div className="min-h-screen bg-(--shop-bg) font-(family-name:--shop-font) pb-24 relative pt-[var(--shop-offset-top,70px)]">
      {/* 1. ENCABEZADO: título centrado, como el resto de las secciones del sitio */}
      <header className="mx-auto max-w-3xl px-4 pt-10 pb-6 text-center md:pt-14">
        <h1 className="m-0 text-4xl font-bold leading-tight text-(--shop-heading) [text-shadow:var(--shop-heading-glow)] md:text-5xl">
          {STORE_CONFIG.text?.storeTitle || STORE_CONFIG.storeName}
        </h1>
        {STORE_CONFIG.text?.storeTagline && (
          <p className="mt-3 text-base text-(--shop-muted) md:text-lg">{STORE_CONFIG.text.storeTagline}</p>
        )}
      </header>

      {/* 2. BÚSQUEDA Y CATEGORÍAS (se queda arriba al bajar) */}
      <div className="sticky top-[var(--shop-sticky-top,70px)] z-30 px-4 py-3">
        <div className="mx-auto flex max-w-3xl flex-row gap-2 rounded-(--shop-radius) border border-(--shop-line) bg-(--shop-surface)/80 p-2 shadow-[0_8px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Buscar producto</span>
            <Search size={16} strokeWidth={2.25} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--shop-subtle)" />
            <input
              type="search"
              placeholder="Buscar…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="!m-0 w-full !rounded-[calc(var(--shop-radius)*0.7)] !border-0 !bg-transparent !py-2.5 !pl-10 !pr-9 !text-sm !text-(--shop-text) !shadow-none !outline-none !ring-0 focus:!bg-(--shop-surface-2)"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Borrar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-(--shop-subtle) hover:text-(--shop-text)"
              >
                <X size={14} strokeWidth={2.5} />
              </button>
            )}
          </label>
          <label className="relative w-[42%] shrink-0 sm:w-56">
            <span className="sr-only">Categoría</span>
            <Filter size={14} strokeWidth={2} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-(--shop-subtle)" />
            <select
              value={selectedCat}
              onChange={(e) => setSelectedCat(e.target.value)}
              className="!m-0 w-full cursor-pointer !appearance-none !rounded-[calc(var(--shop-radius)*0.7)] !border-0 !bg-(--shop-surface-2) !bg-none !py-2.5 !pl-9 !pr-9 !text-sm !text-(--shop-text) !shadow-none !outline-none !ring-0"
            >
              <option value="all">Todo</option>
              {ALL_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <ChevronDown size={14} strokeWidth={2.5} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-(--shop-subtle)" />
          </label>
        </div>
        {!loading && (search || selectedCat !== 'all') && (
          <p className="mx-auto mt-2 max-w-3xl px-1 text-xs text-(--shop-subtle) tabular-nums">
            {filtered.length} producto{filtered.length !== 1 ? 's' : ''}
          </p>
        )}
      </div>

      {/* 3. GRID DE PRODUCTOS */}
      <main className="max-w-7xl mx-auto px-4 md:px-6 py-8">
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {[1,2,3,4,5,6,7,8].map(i => <SkeletonCard key={i} />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24">
            <div className="w-20 h-20 rounded-3xl flex items-center justify-center mb-6 bg-(--shop-accent)/6">
              <ShoppingBag className="text-(--shop-accent)" size={36} strokeWidth={1.5} />
            </div>
            <h3 className="text-lg font-black uppercase tracking-widest text-(--shop-text) mb-2">Sin resultados</h3>
            <p className="text-sm text-(--shop-subtle) mb-6">Intenta ajustar tu búsqueda o categoría.</p>
            <button
              onClick={() => { setSearch(''); setSelectedCat('all'); }}
              className="text-xs font-black uppercase tracking-widest px-5 py-2.5 rounded-xl text-(--shop-on-accent) transition-all hover:scale-105 active:scale-95 bg-(--shop-accent) shadow-[0_4px_16px_color-mix(in_oklab,var(--shop-accent)_25%,transparent)]"
            >
              Limpiar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {filtered.map(p => (
              <ProductCard key={p.uuid} product={p} onOpen={handleOpen} />
            ))}
          </div>
        )}
      </main>

      {/* 4. BOTÓN FLOTANTE DEL CARRITO */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-5 right-5 md:bottom-8 md:right-8 z-[30] text-(--shop-on-accent) w-13 h-13 md:w-16 md:h-16 flex items-center justify-center border-[3px] border-(--shop-bg) group rounded-[20px] bg-(--shop-accent) shadow-[0_8px_32px_color-mix(in_oklab,var(--shop-accent)_33%,transparent),0_2px_8px_rgba(0,0,0,0.15)] transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-110 active:scale-[0.94]"
      >
        <ShoppingCart size={24} strokeWidth={2} />
        {totalItems > 0 && (
          <span
            className="absolute -top-2.5 -right-2.5 text-white text-[10px] font-black w-6 h-6 flex items-center justify-center rounded-full border-2 border-white tabular-nums bg-[#111] shadow-[0_2px_8px_rgba(0,0,0,0.3)]"
          >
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

export default StorePage;