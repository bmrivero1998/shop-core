import React, { useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Minus, Plus, Trash2, X, Truck } from 'lucide-react';
import { useCart } from './CartContext';
import { useProjectConfig } from './hooks/useProjectConfig';
import { ProductImage } from './components/ProductImage';
import { cartShipping, lineShipsFree } from './utils/checkoutTotals';
import { money } from './utils/format';

/** Cajón del carrito. Cierra con Esc o tocando fuera; el foco entra al abrir y la página no se desplaza detrás. */
export const CartModal = () => {
  const { cart, isOpen, setIsOpen, removeFromCart, updateQuantity, cartTotal, cartCurrency, totalItems } = useCart();
  const { config } = useProjectConfig();
  const navigate = useNavigate();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setIsOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, setIsOpen]);

  if (!isOpen) return null;

  // Barra de envío gratis: solo si el negocio la configuró y hay algo que enviar. Cuenta solo lo
  // que se envía (igual que el cobro): boletos/accesos "sin envío" no acercan el envío gratis.
  const { requiresShipping, shippableSubtotal, allFreeShipping } = cartShipping(cart);
  const threshold = requiresShipping && !allFreeShipping && config?.fulfillment_mode !== 'pickup' ? Number(config?.free_shipping_threshold || 0) : 0;
  const missing = Math.max(threshold - shippableSubtotal, 0);
  const progress = threshold > 0 ? Math.min(100, Math.round((shippableSubtotal / threshold) * 100)) : 0;

  const checkout = () => { setIsOpen(false); navigate('/checkout'); };

  return (
    <div className="lm-drawer" role="dialog" aria-modal="true" aria-labelledby="lm-cart-title">
      <div className="lm-drawer__scrim" onClick={() => setIsOpen(false)} />
      <div className="lm-drawer__panel">
        <div className="lm-drawer__head">
          <h2 className="lm-drawer__title" id="lm-cart-title">
            Tu carrito <span className="lm-note lm-num">({totalItems})</span>
          </h2>
          <button ref={closeRef} className="lm-icon-btn" aria-label="Cerrar carrito" onClick={() => setIsOpen(false)}><X size={22} /></button>
        </div>

        {cart.length === 0 ? (
          <div className="lm-vacio">
            <h3 className="lm-h2">Tu carrito está vacío</h3>
            <p>Agrega algo de la tienda y aparecerá aquí.</p>
            <Link to="/store" className="lm-btn" onClick={() => setIsOpen(false)}>Ver la tienda</Link>
          </div>
        ) : (
          <>
            <ul className="lm-drawer__list" style={{ listStyle: 'none', margin: 0 }}>
              {cart.map((item) => {
                const vid = item.selectedVariant?.uuid;
                return (
                  <li key={`${item.uuid}-${vid ?? 'base'}`} className="lm-line">
                    <div className="lm-frame lm-frame--contain"><ProductImage src={item.image} alt={item.name} /></div>
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '.5rem' }}>
                        <div style={{ minWidth: 0 }}>
                          <h3 className="lm-line__name">{item.name}</h3>
                          {item.selectedVariant && <p className="lm-line__var">{item.selectedVariant.variant_name}</p>}
                          {lineShipsFree(item) && <p className="lm-line__var lm-ok">Envío gratis</p>}
                        </div>
                        <button className="lm-icon-btn" style={{ width: 36, height: 36, marginTop: -6 }} aria-label={`Quitar ${item.name}`} onClick={() => removeFromCart(item.uuid, vid)}>
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="lm-line__row">
                        <div className="lm-qty lm-qty--sm" role="group" aria-label={`Cantidad de ${item.name}`}>
                          <button aria-label="Quitar una pieza" disabled={item.quantity <= 1} onClick={() => updateQuantity(item.uuid, -1, vid)}><Minus size={14} /></button>
                          <span className="lm-num">{item.quantity}</span>
                          <button aria-label="Agregar una pieza" onClick={() => updateQuantity(item.uuid, 1, vid)}><Plus size={14} /></button>
                        </div>
                        <strong className="lm-num">{money(item.price * item.quantity, item.currency)}</strong>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>

            <div className="lm-drawer__foot">
              {allFreeShipping && (
                <div className="lm-progress lm-progress--done">
                  <span style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}><Truck size={16} aria-hidden="true" /> <b className="lm-ok">Tu envío es gratis</b></span>
                </div>
              )}
              {threshold > 0 && (
                <div className={`lm-progress ${missing === 0 ? 'lm-progress--done' : ''}`}>
                  <span style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
                    <Truck size={16} aria-hidden="true" />
                    {missing === 0
                      ? <b className="lm-ok">Tu envío es gratis</b>
                      : <>Te faltan <b className="lm-num">{money(missing, cartCurrency)}</b> para envío gratis</>}
                  </span>
                  <div className="lm-progress__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Progreso hacia el envío gratis"><i style={{ width: `${progress}%` }} /></div>
                </div>
              )}
              <div className="lm-row lm-row--total">
                <span>Subtotal</span>
                <span className="lm-num">{money(cartTotal, cartCurrency)}</span>
              </div>
              <p className="lm-hint" style={{ margin: 0 }}>{allFreeShipping ? 'En el siguiente paso nos dices a dónde lo mandamos.' : 'El envío se calcula en el siguiente paso.'}</p>
              <button className="lm-btn lm-btn--block" onClick={checkout}>Continuar al pago</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
