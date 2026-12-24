import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, Minus, Plus, ShoppingBag, Truck, ShieldCheck } from 'lucide-react';
import { useCart } from './CartContext';
import { STORE_CONFIG } from './config';
import { ALL_CATEGORIES } from './data/category';
import { useProjectConfig } from './hooks/useProjectConfig';
import { ProductImage } from './components/ProductImage';
import { money, parseImages, variantPrice, shippingNote } from './utils/format';
import { bundleComplete, bundleLabel, bundleSavings, bundleVariantUuid, isBundleProduct, toSelections, type BundleItem } from './utils/bundle';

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
  /** Combos: talla elegida por pieza (slot_id → variant uuid). */
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    if (!uuid) return;
    setLoading(true);
    setError(false);
    axios
      // Sin "/" al final: con ella la API no reconoce la ruta y responde 401.
      .get(`${STORE_CONFIG.API_URL}/products/resolve/${uuid}/${STORE_CONFIG.PROJECT_UUID}`)
      .then(({ data }) => {
        // El endpoint responde { success, data }; se acepta también el producto directo.
        const p = data?.data ?? data;
        setProduct(p);
        setChosen({});
        document.title = `${p?.name ?? 'Producto'} — ${STORE_CONFIG.storeName}`;
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [uuid]);

  const images = useMemo(() => parseImages(product?.images), [product]);
  const isBundle = isBundleProduct(product);
  const bundleItems: BundleItem[] = isBundle ? product.bundle_items : [];
  const bundleSoldOut = isBundle && product.bundle_available === false;
  const variants: any[] = isBundle ? [] : product?.variants ?? [];
  const needsVariant = variants.length > 0;
  const price = product ? (isBundle ? product.price : variantPrice(product.price, selectedVariant)) : 0;
  const savings = isBundle ? bundleSavings(product) : 0;
  const missingChoice = isBundle ? !bundleComplete(bundleItems, chosen) : needsVariant && !selectedVariant;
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
    if (bundleSoldOut) return;
    if (missingChoice) {
      setShowPick(true);
      document.getElementById('lm-variants')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (isBundle) {
      const selections = toSelections(bundleItems, chosen);
      addToCart({
        ...product,
        quantity: qty,
        price,
        bundleSelections: selections,
        selectedVariant: { uuid: bundleVariantUuid(selections), variant_name: bundleLabel(bundleItems, selections) },
      });
    } else {
      addToCart({ ...product, quantity: qty, selectedVariant: selectedVariant || undefined, price });
    }
    if (goToCheckout) navigate('/checkout');
    else setIsOpen(true);
  };

  const shipping = config ? shippingNote(config as any) : STORE_CONFIG.text.shippingNote;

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
            <p className="lm-product__price lm-num">
              {money(price, product.currency)}
              {savings > 0 && (
                <>
                  {' '}<s className="lm-was">{money(product.compare_at_price, product.currency)}</s>
                  {' '}<span className="lm-save">Ahorras {money(savings, product.currency)}</span>
                </>
              )}
            </p>
            {product.description && <p className="lm-product__desc">{product.description}</p>}

            {isBundle && (
              <div className="lm-section lm-bundle" id="lm-variants">
                <p className="lm-section__title">
                  <span>Arma tu combo</span>
                  {showPick && missingChoice && <span className="lm-error" role="alert">Elige la talla de cada pieza</span>}
                </p>
                <ol className="lm-bundle__list">
                  {bundleItems.map((item, idx) => (
                    <li key={item.slot_id} className="lm-bundle__item">
                      <p className="lm-bundle__name">
                        <span className="lm-num">{idx + 1}.</span> {item.name}
                        {item.variants.length === 0 && <span className="lm-note"> · Incluido</span>}
                      </p>
                      {item.variants.length > 0 && (
                        <div className="lm-chips" role="radiogroup" aria-label={`Talla de ${item.name}`}>
                          {item.variants.map((v) => (
                            <button
                              key={v.uuid}
                              role="radio"
                              aria-checked={chosen[item.slot_id] === v.uuid}
                              disabled={!v.is_available}
                              className="lm-chip"
                              onClick={() => { setChosen((c) => ({ ...c, [item.slot_id]: v.uuid })); setShowPick(false); }}
                            >
                              {v.variant_name}
                            </button>
                          ))}
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            )}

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
              <button className="lm-btn lm-btn--block" disabled={bundleSoldOut} onClick={() => submit(true)}>{bundleSoldOut ? 'Agotado' : STORE_CONFIG.text.buyNow}</button>
              <button className="lm-btn lm-btn--ghost lm-btn--block" disabled={bundleSoldOut} onClick={() => submit(false)}>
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
        <button className="lm-btn" disabled={bundleSoldOut} onClick={() => submit(false)}>
          {bundleSoldOut ? 'Agotado' : missingChoice ? (isBundle ? 'Elegir tallas' : 'Elegir opción') : STORE_CONFIG.text.addToCart}
        </button>
      </div>

      <button className="lm-fab" onClick={() => setIsOpen(true)} aria-label={`Abrir carrito, ${totalItems} artículos`}>
        <ShoppingBag size={22} />
        {totalItems > 0 && <span className="lm-fab__count lm-num">{totalItems}</span>}
      </button>
    </div>
  );
};

export default ProductDetailPage;
