import React from 'react';
import { Link } from 'react-router-dom';

export const EmptyCart: React.FC = () => (
  <div className="lm-shop">
    <div className="lm-result">
      <h1>Tu carrito está vacío</h1>
      <p>Cuando agregues algo de la tienda, lo verás aquí para pagarlo.</p>
      <Link to="/store" className="lm-btn">Ver la tienda</Link>
    </div>
  </div>
);
