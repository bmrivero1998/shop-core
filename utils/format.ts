/** Formato de dinero (centavos → texto). Nunca revienta si falta la moneda. */
export function money(cents: number, currency?: string | null): string {
  const code = (currency || 'usd').toUpperCase();
  try {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: code }).format((Number(cents) || 0) / 100);
  } catch {
    return `$${((Number(cents) || 0) / 100).toFixed(2)}`;
  }
}

/** Precio final de una variante: price_override > 0 se SUMA al precio base (igual que el servidor). */
export function variantPrice(base: number, variant?: { price_override?: number } | null): number {
  const extra = Number(variant?.price_override || 0);
  return extra > 0 ? base + extra : base;
}
