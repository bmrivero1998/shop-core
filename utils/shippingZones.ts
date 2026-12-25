/**
 * Envíos por zonas, peso o monto + recoger en tienda (funciones puras, sin I/O).
 *
 * Es la ÚNICA lógica de tarifas de envío: el backend la usa para cobrar y el
 * storefront tiene un espejo (shop-core: utils/shippingZones.ts; panel: src/utils/shippingZones.ts) para mostrar
 * las opciones. Mantener los dos iguales; los tests de paridad lo vigilan.
 *
 * Dinero en centavos (unidad menor de la moneda del proyecto). Los rangos son
 * semiabiertos [min, max): min inclusive, max exclusivo, para que 0–1000 y
 * 1000–3000 queden contiguos sin traslape. max vacío = sin tope.
 */
import { crProvinceCodeFromName, crProvinceFromPostalCode, mxStateCodeFromName, mxStateFromPostalCode, normalizePostalCode, slugText } from './postalCode';

export type RateType = 'flat' | 'by_weight' | 'by_price';

export interface ShippingRate {
  id: string;
  label: string;
  type: RateType;
  price_cents: number;
  /** by_weight: gramos. by_price: centavos de mercancía. Ignorado en 'flat'. */
  min?: number;
  max?: number | null;
  eta_text?: string;
  /** Envío gratis en esta tarifa si la mercancía llega a este monto (>=, antes del descuento). */
  free_over_cents?: number;
}

export interface ShippingZone {
  id: string;
  name: string;
  /** Países ISO-2 (vacío = cualquiera). */
  countries?: string[];
  /** Códigos o nombres de estado (MX: ver MX_STATES; CR: ver CR_PROVINCES). */
  states?: string[];
  /** Prefijos de CP (ej. "01", "5"). Con `states`, basta con que coincida uno de los dos. */
  postal_prefixes?: string[];
  rates: ShippingRate[];
}

export interface PickupConfig {
  enabled: boolean;
  label?: string;
  address?: string;
  hours?: string;
  instructions?: string;
  price_cents?: number;
}

export type FulfillmentMode = 'shipping' | 'pickup' | 'both';
/** flat = tarifa plana · zones = por zonas/peso/monto · carriers = cotización en vivo con paquetería (Envia.com). */
export type ShippingMode = 'flat' | 'zones' | 'carriers';

export interface ShippingSettings {
  fulfillment_mode?: FulfillmentMode | null;
  shipping_mode?: ShippingMode | null;
  shipping_zones?: ShippingZone[] | null;
  pickup_config?: PickupConfig | null;
  /** Envío gratis global (centavos), aplica a todas las tarifas de envío (no a recoger). */
  free_shipping_threshold?: number | null;
}

export interface ShippingDestination {
  country?: string | null;
  state?: string | null;
  postal_code?: string | null;
}

export interface ShippingOption {
  id: string;
  kind: 'rate' | 'pickup' | 'flat' | 'carrier';
  label: string;
  price_cents: number;
  eta_text?: string;
  zone_id?: string;
  zone_name?: string;
  free?: boolean;
}

/**
 * Lo que importa del carrito para el envío. `subtotal_cents` es la mercancía que se envía antes
 * de descuentos (bandas "por monto"); `free_basis_cents` es el monto con el que se evalúa el envío
 * gratis (con o sin descuento, según el negocio). Si falta, se usa `subtotal_cents`.
 */
export interface ShippingCart {
  subtotal_cents: number;
  weight_grams: number;
  free_basis_cents?: number;
}

export const PICKUP_OPTION_ID = 'pickup';
export const FLAT_OPTION_ID = 'flat';

export const MAX_ZONES = 20;
export const MAX_RATES_PER_ZONE = 10;
export const MAX_ID_LENGTH = 40;

const RATE_TYPES: RateType[] = ['flat', 'by_weight', 'by_price'];

/** Modo efectivo: sin configurar = el comportamiento de siempre (solo envíos con tarifa plana). */
export function effectiveFulfillment(s: ShippingSettings): FulfillmentMode {
  return s.fulfillment_mode === 'pickup' || s.fulfillment_mode === 'both' ? s.fulfillment_mode : 'shipping';
}

export function effectiveShippingMode(s: ShippingSettings): ShippingMode {
  return s.shipping_mode === 'zones' || s.shipping_mode === 'carriers' ? s.shipping_mode : 'flat';
}

/** ¿Hay que usar este módulo, o el cobro sigue el camino plano de siempre? */
export function usesShippingOptions(s: ShippingSettings): boolean {
  return effectiveShippingMode(s) !== 'flat' || effectiveFulfillment(s) !== 'shipping';
}

function normCountry(c: unknown): string {
  return String(c ?? '').trim().toUpperCase();
}

function stateKeys(raw: unknown, country: string): Set<string> {
  const keys = new Set<string>();
  const slug = slugText(raw);
  if (slug) keys.add(slug);
  if (country === 'MX') {
    const code = mxStateCodeFromName(raw);
    if (code) keys.add(slugText(code));
  }
  if (country === 'CR') {
    const code = crProvinceCodeFromName(raw);
    if (code) keys.add(slugText(code));
  }
  return keys;
}

/** Estado del comprador: el que escribió o, si falta, el derivado del CP. */
function destinationStateKeys(dest: ShippingDestination): Set<string> {
  const country = normCountry(dest.country);
  // En Costa Rica el CP dice la provincia sin error, así que manda sobre lo escrito.
  const province = country === 'CR' ? crProvinceFromPostalCode(dest.postal_code) : null;
  if (province) return stateKeys(province.code, country).add(slugText(province.name));
  const keys = stateKeys(dest.state, country);
  if (keys.size === 0 && country === 'MX') {
    const fromCp = mxStateFromPostalCode(dest.postal_code);
    if (fromCp) keys.add(slugText(fromCp.code));
  }
  return keys;
}

export function zoneMatches(zone: ShippingZone, dest: ShippingDestination): boolean {
  const country = normCountry(dest.country);
  const countries = (zone.countries ?? []).map(normCountry).filter(Boolean);
  if (countries.length > 0 && !countries.includes(country)) return false;

  const states = zone.states ?? [];
  const prefixes = (zone.postal_prefixes ?? []).map((p) => String(p).trim()).filter(Boolean);
  if (states.length === 0 && prefixes.length === 0) return true; // zona comodín (por país o global)

  const postal = String(dest.postal_code ?? '').replace(/\s+/g, '').toUpperCase();
  if (prefixes.some((p) => postal.startsWith(p.toUpperCase()))) return true;

  if (states.length > 0) {
    const buyer = destinationStateKeys(dest);
    for (const s of states) {
      for (const k of stateKeys(s, country)) if (buyer.has(k)) return true;
    }
  }
  return false;
}

/** Primera zona (en el orden configurado) que cubre el destino. */
export function resolveZone(zones: ShippingZone[] | null | undefined, dest: ShippingDestination): ShippingZone | null {
  return (zones ?? []).find((z) => zoneMatches(z, dest)) ?? null;
}

function inRange(value: number, min?: number, max?: number | null): boolean {
  if (value < (min ?? 0)) return false;
  if (max !== undefined && max !== null && value >= max) return false;
  return true;
}

/** Tarifas de la zona que aplican a este carrito (peso en gramos, mercancía en centavos). */
export function availableRates(
  zone: ShippingZone,
  cart: ShippingCart,
  globalFreeThreshold = 0,
): ShippingOption[] {
  const freeBasis = cart.free_basis_cents ?? cart.subtotal_cents;
  const out: ShippingOption[] = [];
  for (const rate of zone.rates ?? []) {
    if (rate.type === 'by_weight' && !inRange(cart.weight_grams, rate.min, rate.max)) continue;
    if (rate.type === 'by_price' && !inRange(cart.subtotal_cents, rate.min, rate.max)) continue;

    const freeByRate = (rate.free_over_cents ?? 0) > 0 && freeBasis >= (rate.free_over_cents ?? 0);
    const freeGlobal = globalFreeThreshold > 0 && freeBasis >= globalFreeThreshold;
    const free = freeByRate || freeGlobal;

    out.push({
      id: rate.id,
      kind: 'rate',
      label: rate.label,
      price_cents: free ? 0 : Math.max(0, Math.round(rate.price_cents)),
      eta_text: rate.eta_text,
      zone_id: zone.id,
      zone_name: zone.name,
      free,
    });
  }
  return out;
}

export function pickupOption(pickup: PickupConfig | null | undefined): ShippingOption | null {
  if (!pickup || !pickup.enabled) return null;
  return {
    id: PICKUP_OPTION_ID,
    kind: 'pickup',
    label: pickup.label?.trim() || 'Recoger en tienda',
    price_cents: Math.max(0, Math.round(pickup.price_cents ?? 0)),
    eta_text: pickup.hours?.trim() || undefined,
  };
}

/**
 * Todas las opciones que ve el comprador para este carrito y destino.
 * `flatCost` es el envío plano ya calculado por el camino de siempre (solo se
 * usa en modo `flat` con recoger en tienda activado).
 */
/** Pedido donde todo tiene "envío gratis": la opción más barata queda en 0 y es la única (espejo del backend). */
export function freeCheapestOption(options: ShippingOption[]): ShippingOption[] {
  const ship = options.filter((o) => o.kind !== 'pickup');
  if (ship.length === 0 || ship.every((o) => o.price_cents === 0)) return options;
  const cheapest = ship.reduce((a, b) => (b.price_cents < a.price_cents ? b : a));
  // Con paquetería, el negocio elige cuál al preparar el pedido: no se le muestra una al comprador.
  const option: ShippingOption = cheapest.kind === 'carrier'
    ? { id: cheapest.id, kind: 'carrier', label: 'Envío gratis', price_cents: 0, free: true }
    : { ...cheapest, price_cents: 0, free: true };
  return [option, ...options.filter((o) => o.kind === 'pickup')];
}

/** Opción de los productos con envío gratis que el negocio manda por su cuenta. */
export const OWN_OPTION_ID = 'own';

/**
 * Pedido que el negocio manda por su cuenta: una sola opción en 0, sin paquetería
 * (espejo del backend). Solo dentro del país de la tienda. Recoger en tienda se conserva.
 */
export function ownShippingOptions(options: ShippingOption[], settings: { origin_country?: string | null; fulfillment_mode?: string | null }, country: string): ShippingOption[] {
  const pickup = options.filter((o) => o.kind === 'pickup');
  if (settings.fulfillment_mode === 'pickup' || country.toUpperCase() !== (settings.origin_country || 'MX').toUpperCase()) return pickup;
  return [{ id: OWN_OPTION_ID, kind: 'flat', label: 'Envío gratis de la tienda', price_cents: 0, free: true }, ...pickup];
}

export function listShippingOptions(
  settings: ShippingSettings,
  dest: ShippingDestination,
  cart: ShippingCart,
  flat?: { cost_cents: number; free: boolean },
  /** Modo `carriers`: opciones ya cotizadas y verificadas por el servidor (ver módulo shipping). */
  carrierOptions?: ShippingOption[],
): ShippingOption[] {
  const fulfillment = effectiveFulfillment(settings);
  const options: ShippingOption[] = [];

  if (fulfillment !== 'pickup') {
    const mode = effectiveShippingMode(settings);
    if (mode === 'carriers') {
      const threshold = settings.free_shipping_threshold ?? 0;
      const free = threshold > 0 && (cart.free_basis_cents ?? cart.subtotal_cents) >= threshold;
      for (const o of carrierOptions ?? []) {
        options.push(free ? { ...o, price_cents: 0, free: true } : { ...o, free: false });
      }
    } else if (mode === 'zones') {
      const zone = resolveZone(settings.shipping_zones, dest);
      if (zone) options.push(...availableRates(zone, cart, settings.free_shipping_threshold ?? 0));
    } else if (flat) {
      options.push({
        id: FLAT_OPTION_ID,
        kind: 'flat',
        label: 'Envío estándar',
        price_cents: flat.cost_cents,
        free: flat.free,
      });
    }
  }

  if (fulfillment !== 'shipping') {
    const pickup = pickupOption(settings.pickup_config);
    if (pickup) options.push(pickup);
  }
  return options;
}

export class ShippingSelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ShippingSelectionError';
  }
}

/** Elige la opción pedida; si no pidió ninguna y solo hay una, esa. Lanza un mensaje claro si no hay. */
export function selectShippingOption(options: ShippingOption[], optionId?: string | null): ShippingOption {
  if (options.length === 0) {
    throw new ShippingSelectionError('No hay envío disponible para esa dirección.');
  }
  if (!optionId) {
    if (options.length === 1) return options[0]!;
    throw new ShippingSelectionError('Elige una opción de envío.');
  }
  const hit = options.find((o) => o.id === optionId);
  if (!hit) throw new ShippingSelectionError('La opción de envío elegida ya no está disponible. Elige otra.');
  return hit;
}

// ─── Validación al guardar la configuración ────────────────────────────────

function isNonNegInt(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 && Math.floor(n) === n;
}

/**
 * Valida y normaliza zonas. Devuelve un mensaje de error en español o las
 * zonas limpias (solo campos conocidos, textos recortados).
 */
export function normalizeShippingZones(raw: unknown): { ok: true; zones: ShippingZone[] } | { ok: false; error: string } {
  if (raw === null || raw === undefined) return { ok: true, zones: [] };
  if (!Array.isArray(raw)) return { ok: false, error: 'Las zonas de envío deben ser una lista.' };
  if (raw.length > MAX_ZONES) return { ok: false, error: `Máximo ${MAX_ZONES} zonas de envío.` };

  const zoneIds = new Set<string>();
  const rateIds = new Set<string>();
  const zones: ShippingZone[] = [];

  for (const [zi, z] of raw.entries()) {
    const zname = String(z?.name ?? '').trim();
    const zid = String(z?.id ?? '').trim();
    if (!zid || zid.length > MAX_ID_LENGTH || zoneIds.has(zid)) return { ok: false, error: `La zona ${zi + 1} necesita un identificador único.` };
    zoneIds.add(zid);
    if (!zname || zname.length > 60) return { ok: false, error: `La zona ${zi + 1} necesita un nombre (hasta 60 caracteres).` };

    const countries = Array.isArray(z.countries) ? z.countries.map((c: unknown) => normCountry(c)).filter(Boolean) : [];
    if (countries.some((c: string) => !/^[A-Z]{2}$/.test(c))) return { ok: false, error: `Zona "${zname}": los países van en código de 2 letras (MX, US).` };
    const states = Array.isArray(z.states) ? z.states.map((s: unknown) => String(s).trim()).filter(Boolean) : [];
    const prefixes = Array.isArray(z.postal_prefixes) ? z.postal_prefixes.map((p: unknown) => String(p).trim()).filter(Boolean) : [];
    if (prefixes.some((p: string) => !/^[A-Za-z0-9-]{1,8}$/.test(p))) return { ok: false, error: `Zona "${zname}": prefijos de CP no válidos.` };
    if (states.length > 40 || prefixes.length > 200) return { ok: false, error: `Zona "${zname}": demasiados estados o prefijos.` };

    if (!Array.isArray(z.rates) || z.rates.length === 0) return { ok: false, error: `La zona "${zname}" necesita al menos una tarifa.` };
    if (z.rates.length > MAX_RATES_PER_ZONE) return { ok: false, error: `Zona "${zname}": máximo ${MAX_RATES_PER_ZONE} tarifas.` };

    const rates: ShippingRate[] = [];
    for (const [ri, r] of z.rates.entries()) {
      const rid = String(r?.id ?? '').trim();
      const label = String(r?.label ?? '').trim();
      const where = `Zona "${zname}", tarifa ${ri + 1}`;
      if (!rid || rid.length > MAX_ID_LENGTH || rateIds.has(rid) || rid === PICKUP_OPTION_ID || rid === FLAT_OPTION_ID) {
        return { ok: false, error: `${where}: identificador repetido o no válido.` };
      }
      rateIds.add(rid);
      if (!label || label.length > 60) return { ok: false, error: `${where}: necesita un nombre (hasta 60 caracteres).` };
      if (!RATE_TYPES.includes(r.type)) return { ok: false, error: `${where}: tipo de tarifa no válido.` };
      if (!isNonNegInt(r.price_cents)) return { ok: false, error: `${where}: el precio no puede ser negativo.` };

      const rate: ShippingRate = { id: rid, label, type: r.type, price_cents: r.price_cents };
      if (r.type !== 'flat') {
        const min = r.min ?? 0;
        const max = r.max === undefined || r.max === '' ? null : r.max;
        if (!isNonNegInt(min) || (max !== null && !isNonNegInt(max))) return { ok: false, error: `${where}: el rango debe ser de números enteros positivos.` };
        if (max !== null && max <= min) return { ok: false, error: `${where}: el máximo debe ser mayor al mínimo.` };
        rate.min = min;
        rate.max = max;
      }
      if (r.free_over_cents !== undefined && r.free_over_cents !== null && r.free_over_cents !== 0) {
        if (!isNonNegInt(r.free_over_cents)) return { ok: false, error: `${where}: el monto de envío gratis no es válido.` };
        rate.free_over_cents = r.free_over_cents;
      }
      const eta = String(r.eta_text ?? '').trim();
      if (eta.length > 60) return { ok: false, error: `${where}: el tiempo estimado es demasiado largo.` };
      if (eta) rate.eta_text = eta;
      rates.push(rate);
    }

    // Traslapes: tarifas con el mismo nombre y tipo no pueden cubrir el mismo rango.
    for (let i = 0; i < rates.length; i++) {
      for (let j = i + 1; j < rates.length; j++) {
        const a = rates[i]!;
        const b = rates[j]!;
        if (a.type !== b.type || a.type === 'flat' || a.label.toLowerCase() !== b.label.toLowerCase()) continue;
        const aMax = a.max ?? Infinity;
        const bMax = b.max ?? Infinity;
        if ((a.min ?? 0) < bMax && (b.min ?? 0) < aMax) {
          return { ok: false, error: `Zona "${zname}": las tarifas "${a.label}" se traslapan. Ajusta los rangos.` };
        }
      }
    }

    zones.push({ id: zid, name: zname, countries, states, postal_prefixes: prefixes, rates });
  }
  return { ok: true, zones };
}

export function normalizePickupConfig(raw: unknown): { ok: true; pickup: PickupConfig | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) return { ok: true, pickup: null };
  if (typeof raw !== 'object') return { ok: false, error: 'La configuración de recoger en tienda no es válida.' };
  const p = raw as Record<string, unknown>;
  const clip = (v: unknown, max: number, label: string): string | { error: string } => {
    const s = String(v ?? '').trim();
    return s.length > max ? { error: `${label}: máximo ${max} caracteres.` } : s;
  };
  const label = clip(p.label, 60, 'Nombre de recoger en tienda');
  const address = clip(p.address, 200, 'Dirección del local');
  const hours = clip(p.hours, 100, 'Horario');
  const instructions = clip(p.instructions, 500, 'Instrucciones');
  for (const v of [label, address, hours, instructions]) if (typeof v === 'object') return { ok: false, error: v.error };

  const price = p.price_cents === undefined || p.price_cents === null ? 0 : p.price_cents;
  if (!isNonNegInt(price)) return { ok: false, error: 'El costo de recoger en tienda no puede ser negativo.' };

  const enabled = p.enabled === true || p.enabled === 1;
  if (enabled && !address) return { ok: false, error: 'Escribe la dirección del local para ofrecer recoger en tienda.' };

  return {
    ok: true,
    pickup: {
      enabled,
      label: label as string,
      address: address as string,
      hours: hours as string,
      instructions: instructions as string,
      price_cents: price,
    },
  };
}

/** Un CP válido y de formato correcto es requisito para cotizar envíos a domicilio. */
export function requiresAddress(settings: ShippingSettings, option: ShippingOption | null): boolean {
  if (option?.kind === 'pickup') return false;
  return effectiveFulfillment(settings) !== 'pickup';
}

export function validateDestinationPostal(dest: ShippingDestination): { ok: true } | { ok: false; error: string } {
  const r = normalizePostalCode(dest.country, dest.postal_code);
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
