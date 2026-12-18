import React from 'react';
import { AlertCircle } from 'lucide-react';
import { isAvailable, type BundleItem } from '../utils/bundle';

/**
 * Selector de tallas de un combo: una fila por pieza. Las piezas sin tallas
 * dicen "Incluido". Se usa en el modal de la tienda y en la página de producto.
 */
export const BundlePicker = ({
  items,
  chosen,
  onChoose,
  missing = [],
  id,
}: {
  items: BundleItem[];
  chosen: Record<string, string | undefined>;
  onChoose: (slotId: string, variantUuid: string) => void;
  /** slot_id de las piezas a las que les falta talla (se marcan en rojo tras intentar agregar). */
  missing?: string[];
  id?: string;
}) => (
  <div id={id} className="space-y-2">
    <p className="text-xs md:text-sm font-bold uppercase tracking-widest text-(--shop-subtle)">
      Arma tu combo
    </p>
    <ol className="m-0 p-0 list-none space-y-2">
      {items.map((item, idx) => {
        const isMissing = missing.includes(item.slot_id);
        return (
          <li
            key={item.slot_id}
            className={`rounded-xl border p-3 bg-(--shop-surface-2) ${
              isMissing ? 'border-(--shop-danger)' : 'border-(--shop-line)'
            }`}
          >
            <p className="m-0 flex items-baseline justify-between gap-2 text-sm font-bold text-(--shop-text)">
              <span>
                <span className="tabular-nums text-(--shop-subtle)">{idx + 1}.</span> {item.name}
              </span>
              {item.variants.length === 0 && (
                <span className="text-xs font-bold text-(--shop-ok)">Incluido</span>
              )}
            </p>
            {item.variants.length > 0 && (
              <>
                <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label={`Talla de ${item.name}`}>
                  {item.variants.map((v) => {
                    const selected = chosen[item.slot_id] === v.uuid;
                    const available = isAvailable(v);
                    return (
                      <button
                        key={v.uuid}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={!available}
                        title={available ? undefined : 'Agotada'}
                        onClick={() => onChoose(item.slot_id, v.uuid)}
                        className={`px-3 md:px-4 py-1.5 md:py-2 text-xs md:text-sm rounded-lg transition-all duration-200 disabled:opacity-35 disabled:line-through disabled:cursor-not-allowed ${
                          selected
                            ? 'bg-(--shop-accent) text-(--shop-on-accent) border-0'
                            : 'bg-(--shop-text)/6 enabled:hover:bg-(--shop-text)/12 text-(--shop-text) border border-(--shop-text)/12'
                        }`}
                      >
                        {v.variant_name}
                      </button>
                    );
                  })}
                </div>
                {isMissing && (
                  <p role="alert" className="m-0 mt-2 flex items-center gap-1.5 text-xs font-bold text-(--shop-danger)">
                    <AlertCircle size={14} aria-hidden="true" /> Elige la talla
                  </p>
                )}
              </>
            )}
          </li>
        );
      })}
    </ol>
  </div>
);

/** Precio del combo tachado contra el de las piezas por separado, con "Ahorras $X". */
export const BundleSavings = ({ compareAt, savings, className = '' }: { compareAt?: number; savings: number; className?: string }) =>
  savings > 0 && compareAt ? (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 ${className}`}>
      <s className="text-(--shop-subtle) font-normal">${(compareAt / 100).toFixed(2)}</s>
      <span className="text-(--shop-ok) font-bold">Ahorras ${(savings / 100).toFixed(2)}</span>
    </span>
  ) : null;
