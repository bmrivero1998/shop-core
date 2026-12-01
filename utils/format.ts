/** Formato de dinero (centavos → texto). Nunca revienta si falta la moneda. */
export function money(cents: number, currency?: string | null): string {
  const code = (currency || 'mxn').toUpperCase();
  try {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: code }).format((Number(cents) || 0) / 100);
  } catch {
    return `$${((Number(cents) || 0) / 100).toFixed(2)}`;
  }
}

/** Las imágenes llegan como "a.jpg,b.jpg" o como un JSON ["a.jpg"]. */
export function parseImages(raw?: string | null): string[] {
  if (!raw) return [];
  const s = String(raw).trim();
  if (s.startsWith('[')) {
    try {
      const arr = JSON.parse(s);
      if (Array.isArray(arr)) return arr.map(String).filter(Boolean);
    } catch { /* cae al split */ }
  }
  return s.split(',').map((x) => x.trim()).filter(Boolean);
}

/** Precio final de una variante: price_override > 0 reemplaza al base (igual que el backend). */
export function variantPrice(base: number, variant?: { price_override?: number } | null): number {
  const o = Number(variant?.price_override || 0);
  return o > 0 ? base + o : base;
}
