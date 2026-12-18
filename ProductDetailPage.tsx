import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useCart } from './CartContext';
import { STORE_CONFIG } from './config';
import { 
  ShoppingCart, 
  Minus, 
  Plus, 
  CreditCard,
  Loader2,
  AlertCircle,
  ChevronLeft,
  Share2
} from 'lucide-react';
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


export const ProductDetailPage = () => {
  const { uuid } = useParams<{ uuid: string }>();
  const navigate = useNavigate();
  const { addToCart, setIsOpen } = useCart();
  
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [qty, setQty] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [currentImage, setCurrentImage] = useState(0);
  /** Combos: talla elegida por pieza (slot_id → uuid de la talla). */
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});
  const [showMissing, setShowMissing] = useState(false);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        // Usamos el nuevo endpoint de resolución inteligente
        const { data: response } = await axios.get(
          `${STORE_CONFIG.API_URL}/products/resolve/${uuid}/${STORE_CONFIG.PROJECT_UUID}`
        );
        
        const fetchedProduct = response.data;
        setProduct(fetchedProduct);
        setChosen({});
        setShowMissing(false);

        // Lógica de pre-selección: si el uuid de la URL es una variante, la marcamos
        if (fetchedProduct.uuid !== uuid && fetchedProduct.variants) {
          const match = fetchedProduct.variants.find((v: any) => v.uuid === uuid);
          if (match) setSelectedVariant(match);
        } else if (fetchedProduct.variants?.length > 0) {
          setSelectedVariant(fetchedProduct.variants[0]);
        }

      } catch (err) {
        console.error("Error fetching product:", err);
        setError(true);
      } finally {
        setLoading(false);
      }
    };
    if (uuid) fetchProduct();
  }, [uuid]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-(--shop-surface)">
      <Loader2 className="animate-spin text-(--shop-accent)" size={40} />
    </div>
  );

  if (error || !product) return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-(--shop-surface)">
      <AlertCircle size={64} className="mb-4 text-(--shop-danger) opacity-20" />
      <h2 className="text-2xl font-bold text-(--shop-text)">Producto no disponible</h2>
      <p className="text-(--shop-muted) mt-2">Parece que el enlace ha expirado o el producto ya no existe.</p>
      <button 
        onClick={() => navigate('/')} 
        className="mt-8 px-8 py-3 rounded-full font-bold text-(--shop-on-accent) transition-transform active:scale-95 bg-(--shop-accent)"
      >
        Volver a la tienda
      </button>
    </div>
  );

  const images = product.images?.split(",").filter(Boolean) || [];
  const isBundle = isBundleProduct(product);
  const bundleItems = isBundle ? bundleItemsOf(product) : [];
  const bundleSoldOut = isBundle && product.bundle_available === false;
  const missing = isBundle ? missingSlots(bundleItems, chosen) : [];
  const savings = isBundle ? bundleSavings(product) : 0;
  const finalPrice = !isBundle && selectedVariant?.price_override > 0 ? selectedVariant.price_override : product.price;

  const handleAction = (goToCheckout: boolean) => {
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
      if (goToCheckout) navigate('/checkout');
      else setIsOpen(true);
      return;
    }
    addToCart({
      ...product,
      quantity: qty,
      selectedVariant: selectedVariant || undefined,
      price: finalPrice
    });

    if (goToCheckout) {
      navigate('/checkout');
    } else {
      setIsOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-(--shop-surface)">
      {/* Header móvil minimalista */}
      <div className="md:hidden sticky top-0 z-50 bg-(--shop-surface)/80 backdrop-blur-md flex justify-between items-center px-4 py-3">
        <button onClick={() => navigate(-1)} className="p-2 bg-(--shop-surface-2) rounded-full">
          <ChevronLeft size={20} />
        </button>
        <button className="p-2 bg-(--shop-surface-2) rounded-full">
          <Share2 size={20} />
        </button>
      </div>

      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:gap-12 md:p-8">
        
        {/* Lado Izquierdo: Galería (Full width en móvil, fixed ratio en desktop) */}
        <div className="w-full md:w-1/2 lg:w-3/5">
          <div className="relative aspect-square md:rounded-3xl overflow-hidden bg-(--shop-surface-2)">
            <img 
              src={images[currentImage] || "https://via.placeholder.com/800"} 
              className="w-full h-full object-contain mix-blend-multiply"
              alt={product.name}
            />
            
            {images.length > 1 && (
              <div className="absolute bottom-6 inset-x-0 flex justify-center gap-2">
                {images.map((_: any, i: number) => (
                  <button 
                    key={i} 
                    onClick={() => setCurrentImage(i)}
                    className={`h-1.5 transition-all rounded-full ${
                      i === currentImage ? 'w-8 bg-(--shop-ink)' : 'w-2 bg-black/20'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Lado Derecho: Detalles */}
        <div className="flex-1 px-5 py-8 md:py-0 space-y-8">
          <div className="space-y-2">
            <h1 className="text-3xl md:text-4xl font-black tracking-tight !text-(--shop-text)">
              {product.name}
            </h1>
            <div className="flex items-center gap-4">
              <span className="text-3xl font-black text-(--shop-accent)">
                ${(finalPrice / 100).toFixed(2)}
              </span>
              <span className="text-sm font-bold text-(--shop-subtle) bg-(--shop-surface-2) px-2 py-1 rounded">
                {product.currency?.toUpperCase() || 'MXN'}
              </span>
              {isBundle && (
                <span className="rounded bg-(--shop-accent) px-2 py-1 text-xs font-black uppercase tracking-widest text-(--shop-on-accent)">
                  Combo
                </span>
              )}
            </div>
            {isBundle && <BundleSavings compareAt={product.compare_at_price} savings={savings} className="text-base" />}
          </div>

          <p className="text-(--shop-muted) leading-relaxed text-lg">
            {product.description}
          </p>

          {/* Combo: una talla por pieza */}
          {isBundle && (
            <BundlePicker
              id="shop-bundle-picker"
              items={bundleItems}
              chosen={chosen}
              missing={showMissing ? missing.map((m) => m.slot_id) : []}
              onChoose={(slot, v) => setChosen((c) => ({ ...c, [slot]: v }))}
            />
          )}

          {/* Selector de Variantes */}
          {!isBundle && product.variants?.length > 0 && (
            <div className="space-y-4">
              <label className="text-sm font-black uppercase tracking-widest text-(--shop-subtle)">
                Opciones disponibles
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {product.variants.map((v: any) => (
                  <button
                    key={v.uuid}
                    onClick={() => setSelectedVariant(v)}
                    className={`py-3 px-4 rounded-2xl border-2 text-sm font-bold transition-all ${
                      selectedVariant?.uuid === v.uuid 
                        ? 'border-(--shop-ink) bg-(--shop-ink) text-(--shop-on-ink) shadow-lg' 
                        : 'border-(--shop-line) bg-(--shop-surface) text-(--shop-muted) hover:border-(--shop-line-strong)'
                    }`}
                  >
                    {v.variant_name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Cantidad */}
          <div className="flex items-center justify-between p-4 bg-(--shop-surface-2) rounded-2xl">
            <span className="font-bold text-(--shop-text)">Cantidad</span>
            <div className="flex items-center bg-(--shop-surface) rounded-xl shadow-sm overflow-hidden border border-(--shop-line)">
              <button onClick={() => setQty(q => Math.max(1, q-1))} className="p-3 hover:bg-(--shop-surface-2) text-(--shop-subtle)"><Minus size={18}/></button>
              <span className="w-10 text-center font-black">{qty}</span>
              <button onClick={() => setQty(q => q+1)} className="p-3 hover:bg-(--shop-surface-2) text-(--shop-subtle)"><Plus size={18}/></button>
            </div>
          </div>

          {/* Acciones Desktop (Ocultas en móvil) */}
          <div className="hidden md:grid grid-cols-2 gap-4 pt-4">
            <button
              onClick={() => handleAction(false)}
              disabled={bundleSoldOut}
              className="flex items-center justify-center gap-3 py-5 rounded-2xl font-black border-2 transition-all enabled:hover:bg-(--shop-surface-2) enabled:active:scale-95 disabled:opacity-50 border-(--shop-accent) text-(--shop-accent)"
            >
              <ShoppingCart size={22} />
              Añadir
            </button>
            <button
              onClick={() => handleAction(true)}
              disabled={bundleSoldOut}
              className="flex items-center justify-center gap-3 py-5 rounded-2xl font-black text-(--shop-on-accent) transition-all shadow-xl enabled:hover:opacity-90 enabled:active:scale-95 disabled:opacity-50 bg-(--shop-accent)"
            >
              <CreditCard size={22} />
              {bundleSoldOut ? 'Agotado' : 'Comprar ahora'}
            </button>
          </div>
        </div>
      </div>

      {/* Acciones Móviles: Barra fija inferior */}
      <div className="md:hidden fixed bottom-0 inset-x-0 bg-(--shop-surface) border-t border-(--shop-line) p-4 pb-8 z-50 flex gap-3">
        <button
          onClick={() => handleAction(false)}
          disabled={bundleSoldOut}
          aria-label="Agregar al carrito"
          className="flex-1 flex items-center justify-center py-4 rounded-2xl font-black border-2 enabled:active:scale-95 disabled:opacity-50 transition-transform border-(--shop-accent) text-(--shop-accent)"
        >
          <ShoppingCart size={20} />
        </button>
        <button
          onClick={() => handleAction(true)}
          disabled={bundleSoldOut}
          className="flex-[3] flex items-center justify-center gap-3 py-4 rounded-2xl font-black text-(--shop-on-accent) shadow-lg enabled:active:scale-95 disabled:opacity-50 transition-transform bg-(--shop-accent)"
        >
          <CreditCard size={20} />
          {bundleSoldOut ? 'Agotado' : isBundle && missing.length > 0 ? 'Elegir tallas' : 'Comprar ahora'}
        </button>
      </div>

      {/* Espaciador para no tapar contenido por la barra fija */}
      <div className="h-28 md:hidden"></div>
    </div>
  );
};