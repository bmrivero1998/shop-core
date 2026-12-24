import React, { useMemo, useState } from 'react';
import { findVariant, groupValues, optionTable, pickValue, type OptionVariant } from '../utils/options';

interface Props<V extends OptionVariant> {
  variants: V[];
  /** Para lectores de pantalla: a qué pieza pertenecen las opciones. */
  of?: string;
  /** Marca qué grupos faltan por elegir. */
  showMissing: boolean;
  /** La variante completa, o null mientras falte algo. */
  onPick: (variant: V | null) => void;
}

/** Un grupo de botones por opción (Talla, Color, Modelo…). Lo usan la ficha, el modal y cada pieza de un combo. */
export function OptionPicker<V extends OptionVariant>({ variants, of, showMissing, onPick }: Props<V>) {
  const table = useMemo(() => optionTable(variants), [variants]);
  const [picks, setPicks] = useState<Array<string | undefined>>([]);

  const pick = (group: number, value: string) => {
    const next = pickValue(table, picks, group, value);
    setPicks(next);
    onPick(findVariant(table, next));
  };

  return (
    <div className="lm-options">
      {table.groups.map((name, g) => (
        <div key={name}>
          <p className="lm-section__title">
            <span>{name}{picks[g] !== undefined && table.groups.length > 1 && <span className="lm-options__val">{picks[g]}</span>}</span>
            {showMissing && picks[g] === undefined && <span className="lm-error" role="alert">Falta elegir</span>}
          </p>
          <div className="lm-chips" role="radiogroup" aria-label={of ? `${name} de ${of}` : name}>
            {groupValues(table, g, picks).map(({ value, available }) => (
              <button key={value} type="button" role="radio" aria-checked={picks[g] === value} disabled={!available} className="lm-chip" onClick={() => pick(g, value)}>
                {value}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
