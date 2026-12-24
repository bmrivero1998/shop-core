import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { Search, ShoppingBag } from 'lucide-react';
import { useCart } from './CartContext';
import { bundleSavings, isBundleProduct } from './utils/bundle';
import { STORE_CONFIG } from './config';
import { ALL_CATEGORIES } from './data/category';
import { useProjectConfig } from './hooks/useProjectConfig';
import { ProductImage } from './components/ProductImage';
import { QuickAddModal } from './components/QuickAddModal';
import { money, parseImages, shippingNote, lowestPrice } from './utils/format';
import { lineShipsFree } from './utils/checkoutTotals';
import { withStock } from './utils/options';

export interface Variants {
  uuid: string;
  product_uuid: string;
  variant_name: string;
  price_override: number;
  is_available: boolean;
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
  is_bundle?: boolean;
  bundle_items?: unknown[];
  compare_at_price?: number;
  bundle_available?: boolean;
  sold_out?: boolean;
};

const categoryName = (id?: string) => ALL_CATEGORIES.find((c) => c.id === id)?.name ?? 'General';

/** Un producto con variantes solo está agotado si TODAS lo están. */
const isSoldOut = (p: Product) =>
  isBundleProduct(p) ? p.bundle_available === false : p.sold_out === true || (!!p.variants?.length && p.variants.every((v) => !v.is_available));

const optionCount = (p: Product) => {
  const n = (p.variants ?? []).filter((v) => v.is_available).length;
  return `${n} ${n === 1 ? 'opción' : 'opciones'}`;
};

export const StorePage = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedCat, setSelectedCat] = useState('all');
  const [search, setSearch] = useState('');
  /** Producto abierto en el modal de opciones. */
  const [picking, setPicking] = useState<Product | null>(null);
  const { setIsOpen, totalItems } = useCart();
  const { config } = useProjectConfig();

  useEffect(() => {
    document.title = `${STORE_CONFIG.storeName} — Lemuria México`;
    axios
      .get(`${STORE_CONFIG.API_URL}/products/${STORE_CONFIG.PROJECT_UUID}`)
      .then((res) => setProducts((Array.isArray(res.data) ? res.data : res.data.data || []).map(withStock)))
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  }, []);

  // Solo se ofrecen las categorías que realmente tienen productos
  const tabs = useMemo(() => {
    const ids = Array.from(new Set(products.filter((p) => p.is_active).map((p) => p.category_id || 'general')));
    return ids.map((id) => ({ id, name: categoryName(id === 'general' ? undefined : id) }));
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter(
      (p) =>
        p.is_active &&
        (selectedCat === 'all' || (p.category_id || 'general') === selectedCat) &&
        (!q || p.name.toLowerCase().includes(q)),
    );
  }, [products, selectedCat, search]);

  const shippingLine = config ? `${shippingNote(config as any)}.` : STORE_CONFIG.text.shippingNote;

  return (
    <div className="lm-shop">
      <header className="lm-wrap lm-head">
        <h1 className="lm-title">Tienda oficial</h1>
        <p className="lm-lede">
          Merch y accesos de Lemuria México. <b>{shippingLine}</b>
        </p>
      </header>

      <div className="lm-toolbar">
        <div className="lm-wrap lm-toolbar__row">
          <div className="lm-tabs" role="tablist" aria-label="Categorías">
            <button role="tab" className="lm-tab" aria-selected={selectedCat === 'all'} onClick={() => setSelectedCat('all')}>
              Todo
            </button>
            {tabs.map((t) => (
              <button key={t.id} role="tab" className="lm-tab" aria-selected={selectedCat === t.id} onClick={() => setSelectedCat(t.id)}>
                {t.name}
              </button>
            ))}
          </div>
          <div className="lm-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              className="lm-input"
              placeholder="Buscar"
              aria-label="Buscar productos"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <main className="lm-wrap">
        <div className="lm-grid" aria-busy={loading}>
          {loading && Array.from({ length: 4 }).map((_, i) => <div key={i} className="lm-skeleton" aria-hidden="true" />)}

          {!loading && failed && (
            <div className="lm-empty">
              <h2>No pudimos cargar la tienda</h2>
              <p>Revisa tu conexión e intenta de nuevo.</p>
              <button className="lm-btn lm-btn--ghost" onClick={() => window.location.reload()}>Reintentar</button>
            </div>
          )}

          {!loading && !failed && filtered.length === 0 && (
            <div className="lm-empty">
              <h2>No hay productos con ese filtro</h2>
              <p>Prueba otra categoría o borra la búsqueda.</p>
              <button className="lm-btn lm-btn--ghost" onClick={() => { setSearch(''); setSelectedCat('all'); }}>Ver todo</button>
            </div>
          )}

          {filtered.map((p, i) => {
            const isBundle = isBundleProduct(p);
            const hasVariants = isBundle || !!p.variants?.length;
            const soldOut = isSoldOut(p);
            const savings = isBundle ? bundleSavings(p) : 0;
            const imgs = parseImages(p.images);
            return (
              <article key={p.uuid} className="lm-card">
                <Link to={`/product/${p.uuid}`} aria-label={p.name} tabIndex={-1}>
                  <div className="lm-frame">
                    <span className={`lm-tag ${soldOut ? 'lm-tag--out' : ''}`}>{soldOut ? 'Agotado' : isBundle ? 'Combo' : categoryName(p.category_id)}</span>
                    <ProductImage src={imgs[0]} alt={p.name} eager={i < 4} />
                  </div>
                </Link>
                <div className="lm-card__body">
                  <h2 className="lm-card__name"><Link to={`/product/${p.uuid}`} style={{ color: 'inherit' }}>{p.name}</Link></h2>
                  <div className="lm-card__meta">
                    {isBundle ? (
                      <>
                        <span className="lm-price lm-num">{money(p.price, p.currency)}</span>
                        {savings > 0 && <span className="lm-save">Ahorras {money(savings, p.currency)}</span>}
                      </>
                    ) : (
                      <>
                        <span className="lm-price lm-num">{hasVariants ? 'Desde ' : ''}{money(lowestPrice(p as any), p.currency)}</span>
                        {hasVariants && !soldOut && <span className="lm-note">{optionCount(p)}</span>}
                      </>
                    )}
                    {lineShipsFree(p as any) && <span className="lm-save">Envío gratis</span>}
                  </div>
                  {soldOut ? (
                    <button className="lm-btn lm-btn--ghost lm-btn--sm" disabled>Agotado</button>
                  ) : (
                    <button className={`lm-btn lm-btn--sm ${hasVariants ? 'lm-btn--ghost' : ''}`} aria-haspopup="dialog" onClick={() => setPicking(p)}>
                      {isBundle ? 'Armar combo' : hasVariants ? 'Elegir opción' : STORE_CONFIG.text.addToCart}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </main>

      {picking && <QuickAddModal product={picking} onClose={() => setPicking(null)} />}

      <button className="lm-fab" onClick={() => setIsOpen(true)} aria-label={`Abrir carrito, ${totalItems} ${totalItems === 1 ? 'artículo' : 'artículos'}`}>
        <ShoppingBag size={22} />
        {totalItems > 0 && <span className="lm-fab__count lm-num">{totalItems}</span>}
      </button>
    </div>
  );
};

export default StorePage;
