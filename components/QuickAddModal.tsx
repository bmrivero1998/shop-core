import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useCart } from '../CartContext';
import { STORE_CONFIG } from '../config';
import { useProductChoice } from '../hooks/useProductChoice';
import { money, parseImages } from '../utils/format';
import { lineShipsFree } from '../utils/checkoutTotals';
import { ProductImage } from './ProductImage';
import { ProductOptions } from './ProductOptions';

/**
 * Modal de "Agregar al carrito": se elige opción y cantidad sin salir de la tienda.
 * Se monta al abrir y se desmonta al cerrar, así cada producto empieza limpio.
 */
export const QuickAddModal: React.FC<{ product: any; onClose: () => void }> = ({ product, onClose }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const { setIsOpen } = useCart();
  const choice = useProductChoice(product);
  const { price, qty, savings, isBundle, soldOut } = choice;

  // El <dialog> nativo ya da foco atrapado, Esc, gesto de regresar y foco de vuelta al botón.
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);

  // Safari aún no soporta closedby="any": tocar fuera se revisa por posición.
  const onDialogClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if ('closedBy' in HTMLDialogElement.prototype || e.target !== ref.current) return;
    const r = ref.current.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) ref.current.close();
  };

  const submit = () => {
    if (!choice.add()) {
      ref.current?.querySelector('#lm-variants')?.scrollIntoView({ block: 'center' });
      return;
    }
    ref.current?.close();
    setIsOpen(true);
  };

  return (
    <dialog ref={ref} className="lm-quick" aria-labelledby="lm-quick-title" onClose={onClose} onClick={onDialogClick} {...{ closedby: 'any' }}>
      <div className="lm-quick__head">
        <div className="lm-frame"><ProductImage src={parseImages(product.images)[0]} alt="" eager /></div>
        <div className="lm-quick__info">
          <h1 className="lm-quick__title" id="lm-quick-title">{product.name}</h1>
          <p className="lm-price lm-num">{money(price, product.currency)}</p>
          {savings > 0 && <span className="lm-save">Ahorras {money(savings, product.currency)}</span>}
          {lineShipsFree(product) && <span className="lm-save">Envío gratis</span>}
          <Link to={`/product/${product.uuid}`} className="lm-link">Ver detalles</Link>
        </div>
        <button type="button" className="lm-icon-btn" aria-label="Cerrar" onClick={() => ref.current?.close()}><X size={22} /></button>
      </div>

      <div className="lm-quick__body"><ProductOptions choice={choice} /></div>

      <div className="lm-quick__foot">
        <button type="button" className="lm-btn lm-btn--block" disabled={soldOut} onClick={submit}>
          {soldOut ? 'Agotado' : <>{isBundle ? 'Agregar combo' : STORE_CONFIG.text.addToCart} · <span className="lm-num">{money(price * qty, product.currency)}</span></>}
        </button>
      </div>
    </dialog>
  );
};
