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

/** Precio final de una variante: price_override > 0 se SUMA al precio base (igual que el backend). */
export function variantPrice(base: number, variant?: { price_override?: number } | null): number {
  const o = Number(variant?.price_override || 0);
  return o > 0 ? base + o : base;
}

/**
 * Precio más bajo que de verdad se puede pagar (para "Desde $X"): el mínimo entre las variantes
 * disponibles (base + ajuste). Sin variantes, el precio base.
 */
export function lowestPrice(product: { price: number; variants?: Array<{ price_override?: number; is_available?: boolean | number }> | null }): number {
  const available = (product.variants ?? []).filter((v) => v.is_available !== false && v.is_available !== 0);
  if (available.length === 0) return product.price;
  return Math.min(...available.map((v) => variantPrice(product.price, v)));
}

/**
 * Leyenda de envío de la tienda según cómo cobra el negocio. Con zonas o paquetería el costo
 * depende del código postal, así que no se promete un monto fijo (antes decía "$0.00").
 */
export function shippingNote(config: {
  base_currency?: string;
  shipping_mode?: string | null;
  fulfillment_mode?: string | null;
  shipping_local_cost?: number;
  free_shipping_threshold?: number;
} | null | undefined, fallback = ''): string {
  if (!config) return fallback;
  const cur = config.base_currency;
  const free = Number(config.free_shipping_threshold || 0) > 0 ? ` · gratis desde ${money(Number(config.free_shipping_threshold), cur)}` : '';
  if (config.fulfillment_mode === 'pickup') return 'Recoge tu pedido en nuestra tienda';
  const pickup = config.fulfillment_mode === 'both' ? ' o recoge en tienda' : '';
  if (config.shipping_mode === 'zones' || config.shipping_mode === 'carriers') {
    return `Envío calculado con tu código postal${pickup}${free}`;
  }
  return `Envío a todo México ${money(Number(config.shipping_local_cost || 0), cur)}${pickup}${free}`;
}
