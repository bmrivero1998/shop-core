import React from 'react';
import { Check } from 'lucide-react';

type Step = 'country' | 'address' | 'payment';

/** Pasos del checkout. El paso "País" solo aparece si la tienda vende a más de un país. */
export const CheckoutProgress: React.FC<{ step: Step; withCountry?: boolean; ships?: boolean }> = ({ step, withCountry = false, ships = true }) => {
  const steps: { key: Step; label: string }[] = [
    ...(withCountry ? [{ key: 'country' as Step, label: 'País' }] : []),
    { key: 'address', label: ships ? 'Datos y envío' : 'Tus datos' },
    { key: 'payment', label: 'Pago' },
  ];
  const current = steps.findIndex((s) => s.key === step);

  return (
    <ol className="lm-steps" aria-label="Progreso de la compra">
      {steps.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={s.key} className={`lm-step ${done ? 'lm-step--done' : ''}`} aria-current={active ? 'step' : undefined}>
            <span className="lm-step__dot lm-num">{done ? <Check size={14} aria-hidden="true" /> : i + 1}</span>
            <span className="lm-step__text">{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
};
