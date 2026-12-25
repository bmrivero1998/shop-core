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
import { isBundleLine, type BundleItem } from './bundle';

export interface FreshProduct {
  uuid: string;
  name: string;
  price: number;
  currency?: string;
  is_active?: boolean | number;
  weight_grams?: number | null;
  requires_shipping?: boolean | number | null;
  /** Envío gratis: 'own' = lo manda la tienda · 'envia' = con paquetería. */
  free_shipping_by?: string | null;
  variants?: Array<{ uuid: string; variant_name?: string; price_override?: number; is_available?: boolean | number }>;
  is_bundle?: boolean;
  bundle_items?: BundleItem[];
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
    if (isBundleLine(item)) {
      // Combo: se cobra su precio; cada pieza tiene que seguir con la talla elegida.
      const slots = p.bundle_items ?? [];
      const chosen = new Map((item.bundleSelections ?? []).map((sel) => [sel.slot_id, sel.variant_uuid]));
      const ok = slots.length > 0 && slots.every((slot) => {
        if (slot.is_available === false || slot.is_available === 0) return false;
        if (slot.variants.length === 0) return true;
        const v = slot.variants.find((x) => x.uuid === chosen.get(slot.slot_id));
        return Boolean(v && v.is_available !== false && v.is_available !== 0);
      });
      if (!ok) {
        notices.push(`Quitamos "${label}" porque una de sus piezas o tallas ya no está disponible. Vuelve a armarlo.`);
        changed = true;
        continue;
      }
    } else if (item.selectedVariant) {
      const v = (p.variants ?? []).find((x) => x.uuid === item.selectedVariant!.uuid);
      if (!v || v.is_available === false || v.is_available === 0) {
        notices.push(`Quitamos "${label}" porque esa opción ya no está disponible.`);
        changed = true;
        continue;
      }
      price = variantPrice(p.price, v);
    }
    // La tienda pudo cambiar de moneda: se muestra en la que se va a cobrar.
    const currency = (p.currency || item.currency).toLowerCase();
    const next: CartItem = {
      ...item,
      price,
      weight_grams: p.weight_grams ?? null,
      requires_shipping: !(p.requires_shipping === false || p.requires_shipping === 0),
      free_shipping_by: p.free_shipping_by ?? null,
      currency,
    };
    if (price !== item.price || currency !== item.currency) {
      notices.push(`Actualizamos el precio de "${label}": ahora ${money(price, currency)} (antes ${money(item.price, item.currency)}).`);
      changed = true;
    } else if (next.weight_grams !== item.weight_grams || next.requires_shipping !== item.requires_shipping || next.free_shipping_by !== (item.free_shipping_by ?? null)) {
      changed = true; // datos de envío al día, sin avisar
    }
    items.push(next);
  }
  return { items, notices, changed };
}
