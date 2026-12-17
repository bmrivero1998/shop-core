/**
 * Refresca el carrito guardado con los precios ACTUALES de la tienda (función pura).
 *
 * El carrito vive en localStorage con el precio del momento en que se agregó. El servidor
 * siempre cobra el precio vigente, así que si el negocio cambió un precio el resumen y el botón
 * "Pagar $X" mentían. Aquí se recalcula cada renglón (base + ajuste de variante, igual que el
 * backend) y se quitan los productos/variantes que ya no se venden.
 */
import type { CartItem } from '../CartContext';
import { variantPrice } from './format';

export interface FreshProduct {
  uuid: string;
  name: string;
  price: number;
  currency?: string;
  is_active?: boolean | number;
  weight_grams?: number | null;
  requires_shipping?: boolean | number | null;
  variants?: Array<{ uuid: string; variant_name?: string; price_override?: number; is_available?: boolean | number }>;
}

export interface CartRefreshResult {
  items: CartItem[];
  /** Mensajes para el comprador (vacío si nada cambió). */
  notices: string[];
  changed: boolean;
}

export function refreshCart(cart: CartItem[], products: FreshProduct[], money: (cents: number, cur?: string) => string): CartRefreshResult {
  const byId = new Map(products.map((p) => [p.uuid, p]));
  const notices: string[] = [];
  const items: CartItem[] = [];
  let changed = false;

  for (const item of cart) {
    const p = byId.get(item.uuid);
    const label = item.selectedVariant ? `${item.name} (${item.selectedVariant.variant_name})` : item.name;
    if (!p || p.is_active === false || p.is_active === 0) {
      notices.push(`Quitamos "${label}" porque ya no está disponible.`);
      changed = true;
      continue;
    }
    let price = p.price;
    if (item.selectedVariant) {
      const v = (p.variants ?? []).find((x) => x.uuid === item.selectedVariant!.uuid);
      if (!v || v.is_available === false || v.is_available === 0) {
        notices.push(`Quitamos "${label}" porque esa opción ya no está disponible.`);
        changed = true;
        continue;
      }
      price = variantPrice(p.price, v);
    }
    const next: CartItem = {
      ...item,
      price,
      weight_grams: p.weight_grams ?? null,
      requires_shipping: !(p.requires_shipping === false || p.requires_shipping === 0),
    };
    if (price !== item.price) {
      notices.push(`Actualizamos el precio de "${label}": ahora ${money(price, item.currency)} (antes ${money(item.price, item.currency)}).`);
      changed = true;
    } else if (next.weight_grams !== item.weight_grams || next.requires_shipping !== item.requires_shipping) {
      changed = true; // datos de envío al día, sin avisar
    }
    items.push(next);
  }
  return { items, notices, changed };
}
