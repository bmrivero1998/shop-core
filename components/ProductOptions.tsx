import React from 'react';
import { Minus, Plus } from 'lucide-react';
import type { ProductChoice } from '../hooks/useProductChoice';

/** Opciones de un producto: talla/opción, piezas del combo y cantidad. */
export const ProductOptions: React.FC<{ choice: ProductChoice }> = ({ choice }) => {
  const { qty, setQty, selectedVariant, pickVariant, chosen, pickSlot, showPick, isBundle, bundleItems, variants, missingChoice } = choice;
  return (
    <>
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
                        onClick={() => pickSlot(item.slot_id, v.uuid)}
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

      {variants.length > 0 && (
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
                onClick={() => pickVariant(v)}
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
    </>
  );
};
