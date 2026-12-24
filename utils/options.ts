/**
 * Variantes y subvariantes (Talla → Color → Modelo…).
 *
 * MetriTrak guarda cada combinación en el nombre de la variante: "Talla: M / Color: Negro". Aquí
 * se separa en grupos para que el comprador elija paso a paso. Si los nombres no siguen todos el
 * mismo formato (variantes de antes: "M", "Rojo"), se muestran como una sola lista.
 */
export interface OptionVariant {
  uuid: string;
  variant_name: string;
  is_available: boolean | number;
}

/** "Talla: M / Color: Negro" → [["Talla","M"],["Color","Negro"]]. null si no tiene ese formato. */
export function parseVariantName(name: string): Array<[string, string]> | null {
  const parts = String(name ?? '').split(' / ').map((p) => {
    const i = p.indexOf(':');
    return i < 1 ? null : ([p.slice(0, i).trim(), p.slice(i + 1).trim()] as [string, string]);
  });
  return parts.every((p) => p && p[0] && p[1]) ? (parts as Array<[string, string]>) : null;
}

/** Texto corto para listas: "M / Negro". */
export const shortVariantName = (name: string) => parseVariantName(name)?.map(([, v]) => v).join(' / ') ?? name;

export interface OptionTable<V extends OptionVariant> {
  /** Nombres de los grupos en orden: ["Talla","Color"]. */
  groups: string[];
  rows: Array<{ variant: V; values: string[] }>;
}

export function optionTable<V extends OptionVariant>(variants: V[], fallbackLabel = 'Opción'): OptionTable<V> {
  const parsed = variants.map((v) => parseVariantName(v.variant_name));
  const key = (p: Array<[string, string]> | null) => p?.map(([k]) => k).join('|');
  if (parsed.length > 0 && parsed.every((p) => p && key(p) === key(parsed[0]))) {
    return { groups: parsed[0]!.map(([k]) => k), rows: variants.map((variant, i) => ({ variant, values: parsed[i]!.map(([, v]) => v) })) };
  }
  return { groups: [fallbackLabel], rows: variants.map((variant) => ({ variant, values: [variant.variant_name] })) };
}

const matches = (values: string[], picks: Array<string | undefined>) => picks.every((p, i) => p === undefined || values[i] === p);

/** Valores de un grupo y si aún se pueden comprar con lo elegido en los grupos ANTERIORES. */
export function groupValues<V extends OptionVariant>(t: OptionTable<V>, group: number, picks: Array<string | undefined>) {
  const before = picks.slice(0, group);
  const values = [...new Set(t.rows.map((r) => r.values[group]))];
  return values.map((value) => ({
    value,
    available: t.rows.some((r) => r.values[group] === value && Boolean(r.variant.is_available) && matches(r.values, before)),
  }));
}

/** Elige un valor. Lo ya elegido en los grupos siguientes se conserva solo si esa combinación existe. */
export function pickValue<V extends OptionVariant>(t: OptionTable<V>, picks: Array<string | undefined>, group: number, value: string) {
  const next: Array<string | undefined> = t.groups.map((_, i) => (i < group ? picks[i] : i === group ? value : undefined));
  for (let i = group + 1; i < t.groups.length; i++) {
    if (picks[i] !== undefined && groupValues(t, i, next).some((v) => v.value === picks[i] && v.available)) next[i] = picks[i];
  }
  return next;
}

/** Variante exacta, o null si todavía falta elegir algo. */
export function findVariant<V extends OptionVariant>(t: OptionTable<V>, picks: Array<string | undefined>): V | null {
  if (t.groups.some((_, i) => picks[i] === undefined)) return null;
  return t.rows.find((r) => matches(r.values, picks))?.variant ?? null;
}

const left = (x: any) => (Number(x?.stock_on_hand) || 0) - (Number(x?.stock_reserved) || 0);

/**
 * Marca como agotado lo que ya no tiene piezas.
 *
 * El catálogo público ya NO manda la existencia exacta (stock_on_hand/stock_reserved):
 * el servidor la resuelve y manda solo `is_available` por variante y `sold_out`
 * en el producto. Cuando esos conteos no vienen, se respeta lo que mandó el
 * servidor. Cuando sí vienen (p. ej. vistas internas con el dato crudo), se
 * recalcula igual que antes, para no perder el aviso de "Agotado" al elegir una
 * talla sin piezas.
 */
export function withStock<P extends object>(product: P): P & { sold_out?: boolean } {
  const p = product as any;
  if (!p?.track_inventory || p.is_bundle) return p;
  if (p.variants?.length) {
    return { ...p, variants: p.variants.map((v: any) => (v.stock_on_hand === undefined || left(v) > 0 ? v : { ...v, is_available: false })) };
  }
  return { ...p, sold_out: p.stock_on_hand !== undefined ? left(p) <= 0 : p.sold_out === true };
}
