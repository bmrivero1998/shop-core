import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Minus, Plus, ShoppingBag, Truck, ShieldCheck } from 'lucide-react';
import { useCart } from './CartContext';
import { STORE_CONFIG } from './config';
import { ALL_CATEGORIES } from './data/category';
import { useProjectConfig } from './hooks/useProjectConfig';
import { ProductImage } from './components/ProductImage';
import { money, parseImages, variantPrice } from './utils/format';

export const ProductDetailPage = () => {
  const { uuid } = useParams<{ uuid: string }>();
  const navigate = useNavigate();
  const { addToCart, setIsOpen, totalItems } = useCart();
  const { config } = useProjectConfig();

  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [qty, setQty] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  const [showPick, setShowPick] = useState(false);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!uuid) return;
    setLoading(true);
    setError(false);
    axios
      .get(`${STORE_CONFIG.API_URL}/products/resolve/${uuid}/${STORE_CONFIG.PROJECT_UUID}/`)
      .then(({ data }) => {
        setProduct(data);
        document.title = `${data?.name ?? 'Producto'} — ${STORE_CONFIG.storeName}`;
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [uuid]);

  const images = useMemo(() => parseImages(product?.images), [product]);
  const variants: any[] = product?.variants ?? [];
  const needsVariant = variants.length > 0;
  const price = product ? variantPrice(product.price, selectedVariant) : 0;
  const category = ALL_CATEGORIES.find((c) => c.id === product?.category_id)?.name;

  if (loading) {
    return (
      <div className="lm-shop lm-shop--product">
        <div className="lm-wrap lm-product" aria-busy="true">
          <div className="lm-skeleton" />
          <div className="lm-skeleton" style={{ aspectRatio: '4 / 3' }} />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="lm-shop">
        <div className="lm-result">
          <h1>No encontramos este producto</h1>
          <p>Puede que ya no esté disponible. Mira el resto de la tienda.</p>
          <Link to="/store" className="lm-btn">Ir a la tienda</Link>
        </div>
      </div>
    );
  }

  const submit = (goToCheckout: boolean) => {
    if (needsVariant && !selectedVariant) {
      setShowPick(true);
      document.getElementById('lm-variants')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    addToCart({ ...product, quantity: qty, selectedVariant: selectedVariant || undefined, price });
    if (goToCheckout) navigate('/checkout');
    else setIsOpen(true);
  };

  const shipping = config
    ? `Envío a todo México ${money(config.shipping_local_cost, config.base_currency)}${
        config.free_shipping_threshold > 0 ? ` · gratis desde ${money(config.free_shipping_threshold, config.base_currency)}` : ''
      }`
    : STORE_CONFIG.text.shippingNote;

  return (
    <div className="lm-shop lm-shop--product">
      <div className="lm-wrap">
        <Link to="/store" className="lm-back"><ArrowLeft size={16} aria-hidden="true" /> Tienda</Link>

        <div className="lm-product">
          <div>
            <div className="lm-frame lm-frame--contain">
              <ProductImage src={images[current]} alt={product.name} eager />
            </div>
            {images.length > 1 && (
              <div className="lm-thumbs" aria-label="Fotos del producto">
                {images.map((src, i) => (
                  <button key={src} className="lm-thumb" aria-current={i === current} aria-label={`Ver foto ${i + 1}`} onClick={() => setCurrent(i)}>
                    <img src={src} alt="" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lm-product__info">
            {category && <p className="lm-note" style={{ margin: 0 }}>{category}</p>}
            <h1 className="lm-product__name">{product.name}</h1>
            <p className="lm-product__price lm-num">{money(price, product.currency)}</p>
            {product.description && <p className="lm-product__desc">{product.description}</p>}

            {needsVariant && (
              <div className="lm-section" id="lm-variants" role="radiogroup" aria-label="Opción">
                <p className="lm-section__title">
                  <span>Opción</span>
                  {showPick && !selectedVariant && <span className="lm-error" role="alert">Elige una opción para continuar</span>}
                </p>
                <div className="lm-chips">
                  {variants.map((v) => (
                    <button
                      key={v.uuid}
                      role="radio"
                      aria-checked={selectedVariant?.uuid === v.uuid}
                      disabled={!v.is_available}
                      className="lm-chip"
                      onClick={() => { setSelectedVariant(v); setShowPick(false); }}
                    >
                      {v.variant_name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="lm-section">
              <p className="lm-section__title"><span>Cantidad</span></p>
              <div className="lm-qty" role="group" aria-label="Cantidad">
                <button aria-label="Quitar una pieza" disabled={qty <= 1} onClick={() => setQty((q) => Math.max(1, q - 1))}><Minus size={16} /></button>
                <span className="lm-num" aria-live="polite">{qty}</span>
                <button aria-label="Agregar una pieza" disabled={qty >= 99} onClick={() => setQty((q) => Math.min(99, q + 1))}><Plus size={16} /></button>
              </div>
            </div>

            <div className="lm-actions">
              <button className="lm-btn lm-btn--block" onClick={() => submit(true)}>{STORE_CONFIG.text.buyNow}</button>
              <button className="lm-btn lm-btn--ghost lm-btn--block" onClick={() => submit(false)}>
                <ShoppingBag size={18} aria-hidden="true" /> {STORE_CONFIG.text.addToCart}
              </button>
            </div>

            <ul className="lm-perks">
              <li><Truck size={18} aria-hidden="true" /> {shipping}</li>
              <li><ShieldCheck size={18} aria-hidden="true" /> Pago seguro con tarjeta. Recibes tu confirmación por correo.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Barra de compra fija en móvil (en escritorio las acciones van en la ficha) */}
      <div className="lm-buybar">
        <span className="lm-price lm-num">{money(price * qty, product.currency)}</span>
        <button className="lm-btn" onClick={() => submit(false)}>{needsVariant && !selectedVariant ? 'Elegir opción' : STORE_CONFIG.text.addToCart}</button>
      </div>

      <button className="lm-fab" onClick={() => setIsOpen(true)} aria-label={`Abrir carrito, ${totalItems} artículos`}>
        <ShoppingBag size={22} />
        {totalItems > 0 && <span className="lm-fab__count lm-num">{totalItems}</span>}
      </button>
    </div>
  );
};

export default ProductDetailPage;
