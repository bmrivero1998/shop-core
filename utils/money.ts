import { STORE_CONFIG } from '../config';

const ZERO_DECIMAL = new Set(['CLP', 'JPY', 'KRW', 'VND']);

/** Centavos → "$1,250.00 MXN" en el idioma de la tienda. Un solo formato para toda la tienda. */
export function money(minor: number, currency: string = 'MXN'): string {
  const code = (currency || 'MXN').toUpperCase();
  const factor = ZERO_DECIMAL.has(code) ? 1 : 100;
  try {
    return new Intl.NumberFormat(STORE_CONFIG.locale || 'es-MX', { style: 'currency', currency: code }).format((minor || 0) / factor);
  } catch {
    return `${((minor || 0) / factor).toFixed(factor === 1 ? 0 : 2)} ${code}`;
  }
}
