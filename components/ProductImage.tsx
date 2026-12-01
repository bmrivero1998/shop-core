import React, { useState } from 'react';
import { STORE_CONFIG } from '../config';

/**
 * Imagen de producto con respaldo: si no hay URL o la carga falla, se muestra
 * el logo en lugar del texto alternativo roto desbordando la tarjeta.
 */
export const ProductImage: React.FC<{ src?: string; alt: string; eager?: boolean }> = ({ src, alt, eager }) => {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div className="lm-frame__empty" role="img" aria-label={`${alt} (sin imagen)`}>
        <img src={STORE_CONFIG.placeholderImage} alt="" />
      </div>
    );
  }
  return <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />;
};
