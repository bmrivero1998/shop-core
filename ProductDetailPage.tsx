import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { ArrowLeft, ShoppingBag, Truck, ShieldCheck } from 'lucide-react';
import { useCart } from './CartContext';
import { STORE_CONFIG } from './config';
import { ALL_CATEGORIES } from './data/category';
import { useProjectConfig } from './hooks/useProjectConfig';
import { lineShipsFree } from './utils/checkoutTotals';
import { ProductImage } from './components/ProductImage';
import { money, parseImages, shippingNote } from './utils/format';
import { withStock } from './utils/options';
import { useProductChoice } from './hooks/useProductChoice';
import { ProductOptions } from './components/ProductOptions';

export const ProductDetailPage = () => {
  const { uuid } = useParams<{ uuid: string }>();
  const navigate = useNavigate();
  const { setIsOpen, totalItems } = useCart();
  const { config } = useProjectConfig();

  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const choice = useProductChoice(product);
  const { qty, isBundle, soldOut, price, savings, missingChoice } = choice;
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    if (!uuid) return;
    setLoading(true);
    setError(false);
    axios
      // Sin "/" al final: con ella la API no reconoce la ruta y responde 401.
      .get(`${STORE_CONFIG.API_URL}/products/resolve/${uuid}/${STORE_CONFIG.PROJECT_UUID}`)
      .then(({ data }) => {
        // El endpoint responde { success, data }; se acepta también el producto directo.
        const p = withStock(data?.data ?? data);
        setProduct(p);
        choice.reset();
        document.title = `${p?.name ?? 'Producto'} — ${STORE_CONFIG.storeName}`;
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [uuid]);

  const images = useMemo(() => parseImages(product?.images), [product]);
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
    if (!choice.add()) {
      document.getElementById('lm-variants')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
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

            <ProductOptions key={product.uuid} choice={choice} />

            <div className="lm-actions">
              <button className="lm-btn lm-btn--block" disabled={soldOut} onClick={() => submit(true)}>{soldOut ? 'Agotado' : STORE_CONFIG.text.buyNow}</button>
              <button className="lm-btn lm-btn--ghost lm-btn--block" disabled={soldOut} onClick={() => submit(false)}>
                <ShoppingBag size={18} aria-hidden="true" /> {STORE_CONFIG.text.addToCart}
              </button>
            </div>

            <ul className="lm-perks">
              <li><Truck size={18} aria-hidden="true" /> {lineShipsFree(product) ? <b className="lm-ok">Envío gratis en este producto</b> : shipping}</li>
              <li><ShieldCheck size={18} aria-hidden="true" /> Pago seguro con tarjeta. Recibes tu confirmación por correo.</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Barra de compra fija en móvil (en escritorio las acciones van en la ficha) */}
      <div className="lm-buybar">
        <span className="lm-price lm-num">{money(price * qty, product.currency)}</span>
        <button className="lm-btn" disabled={soldOut} onClick={() => submit(false)}>
          {soldOut ? 'Agotado' : missingChoice ? 'Elegir opciones' : STORE_CONFIG.text.addToCart}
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
