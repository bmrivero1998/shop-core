/**
 * Combos (paquetes) en la tienda.
 *
 * El backend manda en cada combo `is_bundle`, `bundle_items` (sus piezas, cada
 * una con sus tallas) y `compare_at_price`. En el carrito, un combo se guarda
 * con `bundleSelections` (la talla de cada pieza) y un `selectedVariant`
 * sintético cuyo uuid empieza con "bundle:". Así el carrito, el resumen y los
 * botones de +/− funcionan igual que con cualquier variante: dos combos con
 * tallas distintas son dos renglones distintos.
 */

export interface BundleItemVariant {
  uuid: string;
  variant_name: string;
  is_available: boolean | number;
}

export interface BundleItem {
  slot_id: string;
  product_uuid: string;
  name: string;
  images?: string | null;
  price: number;
  is_available: boolean | number;
  variants: BundleItemVariant[];
}

export interface BundleSelection {
  slot_id: string;
  variant_uuid: string | null;
}

export const BUNDLE_VARIANT_PREFIX = 'bundle:';

export function isBundleProduct(p: { is_bundle?: boolean; bundle_items?: unknown[] } | null | undefined): boolean {
  return Boolean(p?.is_bundle && Array.isArray(p.bundle_items) && p.bundle_items.length > 0);
}

/** Piezas del combo, con `variants` siempre como arreglo. */
export function bundleItemsOf(p: { bundle_items?: unknown } | null | undefined): BundleItem[] {
  if (!p || !Array.isArray(p.bundle_items)) return [];
  return (p.bundle_items as BundleItem[]).map((i) => ({ ...i, variants: Array.isArray(i.variants) ? i.variants : [] }));
}

/** ¿El renglón del carrito es un combo? */
export function isBundleLine(item: { bundleSelections?: BundleSelection[]; selectedVariant?: { uuid: string } }): boolean {
  return Array.isArray(item.bundleSelections) || Boolean(item.selectedVariant?.uuid?.startsWith(BUNDLE_VARIANT_PREFIX));
}

/** Piezas que piden talla. */
export function slotsNeedingChoice(items: BundleItem[]): BundleItem[] {
  return items.filter((i) => i.variants.length > 0);
}

/** ¿Ya eligió talla en todas las piezas que la piden? */
export function bundleComplete(items: BundleItem[], chosen: Record<string, string | undefined>): boolean {
  return slotsNeedingChoice(items).every((i) => Boolean(chosen[i.slot_id]));
}

/** Piezas a las que todavía les falta la talla. */
export function missingSlots(items: BundleItem[], chosen: Record<string, string | undefined>): BundleItem[] {
  return slotsNeedingChoice(items).filter((i) => !chosen[i.slot_id]);
}

/** Variante disponible (el backend manda boolean o 0/1). */
export function isAvailable(x: { is_available?: boolean | number }): boolean {
  return x.is_available !== false && x.is_available !== 0;
}

export function toSelections(items: BundleItem[], chosen: Record<string, string | undefined>): BundleSelection[] {
  return items.map((i) => ({ slot_id: i.slot_id, variant_uuid: i.variants.length ? chosen[i.slot_id] ?? null : null }));
}

/** "Sudadera: M · Playera: L · Gorra" — lo que se ve en el carrito. */
export function bundleLabel(items: BundleItem[], selections: BundleSelection[]): string {
  const bySlot = new Map(selections.map((s) => [s.slot_id, s.variant_uuid]));
  return items
    .map((i) => {
      const vid = bySlot.get(i.slot_id);
      const v = i.variants.find((x) => x.uuid === vid);
      return v ? `${i.name}: ${v.variant_name}` : i.name;
    })
    .join(' · ');
}

/** Llave estable del combo con sus tallas (dos combos iguales se juntan en un renglón). */
export function bundleVariantUuid(selections: BundleSelection[]): string {
  return BUNDLE_VARIANT_PREFIX + selections.map((s) => `${s.slot_id}=${s.variant_uuid ?? ''}`).join(',');
}

/** Lo que cuestan las piezas por separado menos el precio del combo (0 si no ahorra). */
export function bundleSavings(p: { price: number; compare_at_price?: number }): number {
  return Math.max((Number(p.compare_at_price) || 0) - (Number(p.price) || 0), 0);
}

/** Renglón del carrito tal como lo esperan /payments/create-intent (Stripe, PayPal, Mercado Pago) y /shipping/quote. */
export function checkoutLine(item: {
  uuid: string;
  quantity: number;
  selectedVariant?: { uuid: string };
  bundleSelections?: BundleSelection[];
}): { uuid: string; quantity: number; variant_uuid: string | null; bundle_selections?: BundleSelection[] } {
  if (isBundleLine(item)) {
    return { uuid: item.uuid, quantity: item.quantity, variant_uuid: null, bundle_selections: item.bundleSelections ?? [] };
  }
  return { uuid: item.uuid, quantity: item.quantity, variant_uuid: item.selectedVariant?.uuid || null };
}
