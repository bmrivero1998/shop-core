import { useState } from 'react';
import { useCart } from '../CartContext';
import { variantPrice } from '../utils/format';
import { bundleComplete, bundleLabel, bundleSavings, bundleVariantUuid, isBundleProduct, toSelections, type BundleItem } from '../utils/bundle';

/**
 * Lo que el comprador elige de un producto (opción, piezas del combo, cantidad) y cómo se agrega
 * al carrito. Es la ÚNICA lógica: la usan la ficha y el modal de "Agregar al carrito".
 */
export function useProductChoice(product: any) {
  const { addToCart } = useCart();
  const [qty, setQty] = useState(1);
  const [selectedVariant, setSelectedVariant] = useState<any>(null);
  /** Combos: talla elegida por pieza (slot_id → variant uuid). */
  const [chosen, setChosen] = useState<Record<string, string | undefined>>({});
  /** Intentó agregar sin elegir: se muestra el aviso. */
  const [showPick, setShowPick] = useState(false);

  const isBundle = isBundleProduct(product);
  const bundleItems: BundleItem[] = isBundle ? product.bundle_items : [];
  const variants: any[] = isBundle ? [] : product?.variants ?? [];
  const soldOut = isBundle ? product.bundle_available === false : product?.sold_out === true || (variants.length > 0 && variants.every((v) => !v.is_available));
  const price: number = product ? (isBundle ? product.price : variantPrice(product.price, selectedVariant)) : 0;
  const savings = isBundle ? bundleSavings(product) : 0;
  const missingChoice = isBundle ? !bundleComplete(bundleItems, chosen) : variants.length > 0 && !selectedVariant;

  const reset = () => { setQty(1); setSelectedVariant(null); setChosen({}); setShowPick(false); };
  const pickVariant = (v: any | null) => { setSelectedVariant(v); if (v) setShowPick(false); };
  const pickSlot = (slotId: string, variantUuid: string | undefined) => { setChosen((c) => ({ ...c, [slotId]: variantUuid })); };

  /** Agrega al carrito. Devuelve false (y enciende el aviso) si falta elegir algo. */
  const add = (): boolean => {
    if (!product || soldOut) return false;
    if (missingChoice) { setShowPick(true); return false; }
    if (isBundle) {
      const selections = toSelections(bundleItems, chosen);
      addToCart({
        ...product,
        quantity: qty,
        price,
        bundleSelections: selections,
        selectedVariant: { uuid: bundleVariantUuid(selections), variant_name: bundleLabel(bundleItems, selections) },
      });
    } else {
      addToCart({ ...product, quantity: qty, selectedVariant: selectedVariant || undefined, price });
    }
    return true;
  };

  return { qty, setQty, selectedVariant, pickVariant, chosen, pickSlot, showPick, isBundle, bundleItems, variants, soldOut, price, savings, missingChoice, reset, add };
}

export type ProductChoice = ReturnType<typeof useProductChoice>;
