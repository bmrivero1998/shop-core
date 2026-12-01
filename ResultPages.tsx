import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import { useCart } from './CartContext';
import './shop.css';

/** Pago aprobado: se vacía el carrito (con la misma llave que usa CartContext) y se dice qué sigue. */
export const SuccessPage = () => {
  const { clearCart } = useCart();
  // Antes borraba 'mt_cart', una llave que no existe: el carrito nunca se vaciaba tras pagar.
  useEffect(() => { clearCart(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <div className="lm-shop">
      <div className="lm-result">
        <span className="lm-result__icon lm-result__icon--ok"><Check size={30} aria-hidden="true" /></span>
        <h1>¡Gracias por tu compra!</h1>
        <p>Tu pago fue aprobado. Te enviamos la confirmación por correo; revisa también tu carpeta de spam. Si algo no llega en unos minutos, escríbenos.</p>
        <div className="lm-result__actions">
          <Link to="/store" className="lm-btn">Seguir en la tienda</Link>
          <Link to="/" className="lm-btn lm-btn--ghost">Volver al inicio</Link>
        </div>
      </div>
    </div>
  );
};

/** Pago no completado: el carrito se conserva para reintentar. */
export const ErrorPage = () => (
  <div className="lm-shop">
    <div className="lm-result">
      <span className="lm-result__icon"><X size={30} aria-hidden="true" /></span>
      <h1>No se completó el pago</h1>
      <p>No te cobramos nada. Tu carrito sigue guardado: puedes intentar de nuevo o usar otra tarjeta.</p>
      <div className="lm-result__actions">
        <Link to="/checkout" className="lm-btn">Intentar de nuevo</Link>
        <Link to="/store" className="lm-btn lm-btn--ghost">Volver a la tienda</Link>
      </div>
    </div>
  </div>
);
