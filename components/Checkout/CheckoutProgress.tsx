// src/shop/components/Checkout/CheckoutProgress.tsx
import React from 'react';
import { Globe, MapPin, CreditCard, Check } from 'lucide-react';

interface CheckoutProgressProps {
  step: 'country' | 'address' | 'payment';
}

export const CheckoutProgress: React.FC<CheckoutProgressProps> = ({ step }) => {
  const steps = [
    { key: 'country', label: 'País', icon: Globe },
    { key: 'address', label: 'Envío', icon: MapPin },
    { key: 'payment', label: 'Pago', icon: CreditCard }
  ];

  // Índices para lógica de completado
  const stepIndex = { country: 0, address: 1, payment: 2 };
  const currentIdx = stepIndex[step];

  return (
    <div className="w-full py-1 md:py-4">
      <div className="flex items-center justify-center">
        {steps.map((s, idx) => {
          const isCompleted = idx < currentIdx;
          const isActive = idx === currentIdx;
          const Icon = s.icon;

          return (
            <React.Fragment key={s.key}>
              {/* Círculo del Step */}
              <div className="flex flex-col items-center gap-1 md:gap-2 relative z-10">
                <div
                  className={`w-8 h-8 md:w-12 md:h-12 rounded-full flex items-center justify-center transition-all duration-500 border-2 ${
                    isCompleted
                      ? 'bg-(--shop-accent) border-(--shop-accent) text-(--shop-on-accent)'
                      : isActive
                        ? 'bg-(--shop-surface) border-(--shop-accent) text-(--shop-accent) shadow-lg shadow-(--shop-accent)/12 md:scale-110'
                        : 'bg-(--shop-surface-2) border-(--shop-line) text-(--shop-subtle)'
                  }`}
                >
                  {isCompleted ? (
                    <Check size={16} strokeWidth={3} className="animate-[shop-zoom-in_0.3s_ease-out]" />
                  ) : (
                    <Icon size={16} />
                  )}
                </div>
                
                <span
                  className={`text-[9px] md:text-[10px] font-black uppercase tracking-widest transition-colors duration-300 ${
                    isActive ? 'text-(--shop-accent)' : isCompleted ? 'text-(--shop-text)' : 'text-(--shop-subtle)'
                  }`}
                >
                  {s.label}
                </span>
              </div>

              {/* Conector (Línea) */}
              {idx < steps.length - 1 && (
                <div className="w-12 md:w-24 h-0.5 md:h-1 mx-2 -mt-5 md:mt-0 rounded-full overflow-hidden relative bg-(--shop-text)/8">
                  <div
                    className={`absolute inset-0 transition-all duration-700 ease-out bg-(--shop-accent) ${
                      idx < currentIdx ? 'w-full' : 'w-0'
                    }`}
                  />
                </div>
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};