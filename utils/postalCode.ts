/**
 * Validación de código postal (función pura, sin I/O).
 *
 * El formato se valida por país. Para México además se deriva el estado a
 * partir de los dos primeros dígitos (rango por estado), que sirve para
 * autocompletar el estado y casar zonas de envío. Es una aproximación: unos
 * pocos CP de frontera entre estados pueden caer en el estado vecino, así que
 * NUNCA se usa para rechazar una compra — solo el formato rechaza.
 *
 * Espejo en el storefront: shop-core (utils/postalCode.ts) y el panel. Mantener iguales.
 */

const FORMATS: Record<string, { re: RegExp; example: string }> = {
  MX: { re: /^\d{5}$/, example: '06600' },
  US: { re: /^\d{5}(-\d{4})?$/, example: '90210' },
  ES: { re: /^\d{5}$/, example: '28013' },
  CO: { re: /^\d{6}$/, example: '110111' },
  PE: { re: /^\d{5}$/, example: '15001' },
  CL: { re: /^\d{7}$/, example: '8320000' },
  CR: { re: /^[1-7]\d{4}$/, example: '10101' },
  FR: { re: /^\d{5}$/, example: '75001' },
  DE: { re: /^\d{5}$/, example: '10115' },
  IT: { re: /^\d{5}$/, example: '00100' },
  PT: { re: /^\d{4}-\d{3}$/, example: '1000-001' },
  AR: { re: /^([A-Za-z]\d{4}[A-Za-z]{3}|\d{4})$/, example: '1425' },
  CA: { re: /^[A-Za-z]\d[A-Za-z] ?\d[A-Za-z]\d$/, example: 'K1A 0B1' },
};

/** Cualquier otro país: 3–10 caracteres alfanuméricos, espacios o guion. */
const GENERIC = /^[A-Za-z0-9][A-Za-z0-9 -]{1,8}[A-Za-z0-9]$/;

export type PostalCodeResult = { ok: true; value: string } | { ok: false; error: string };

export function normalizePostalCode(country: string | null | undefined, raw: unknown): PostalCodeResult {
  const cc = String(country ?? '').trim().toUpperCase();
  const value = String(raw ?? '').trim().replace(/\s+/g, ' ');
  if (!value) return { ok: false, error: 'Escribe tu código postal.' };

  const fmt = FORMATS[cc];
  if (fmt) {
    if (!fmt.re.test(value)) {
      return { ok: false, error: `El código postal no es válido para ${cc} (ejemplo: ${fmt.example}).` };
    }
    return { ok: true, value: cc === 'CA' ? value.toUpperCase().replace(/^(.{3}) ?(.{3})$/, '$1 $2') : value };
  }

  if (!GENERIC.test(value)) return { ok: false, error: 'El código postal no es válido.' };
  return { ok: true, value };
}

/** Un estado mexicano: código corto, nombre y rangos de los 2 primeros dígitos del CP. */
export interface MxState {
  code: string;
  name: string;
  aliases: string[];
  /** Rangos [desde, hasta] inclusivos sobre los dos primeros dígitos del CP. */
  ranges: Array<[number, number]>;
}

export const MX_STATES: MxState[] = [
  { code: 'CMX', name: 'Ciudad de México', aliases: ['cdmx', 'distrito federal', 'df', 'mexico city'], ranges: [[1, 16]] },
  { code: 'AGU', name: 'Aguascalientes', aliases: ['ags'], ranges: [[20, 20]] },
  { code: 'BCN', name: 'Baja California', aliases: ['bc'], ranges: [[21, 22]] },
  { code: 'BCS', name: 'Baja California Sur', aliases: [], ranges: [[23, 23]] },
  { code: 'CAM', name: 'Campeche', aliases: ['camp'], ranges: [[24, 24]] },
  { code: 'COA', name: 'Coahuila', aliases: ['coahuila de zaragoza'], ranges: [[25, 27]] },
  { code: 'COL', name: 'Colima', aliases: [], ranges: [[28, 28]] },
  { code: 'CHP', name: 'Chiapas', aliases: ['chis'], ranges: [[29, 30]] },
  { code: 'CHH', name: 'Chihuahua', aliases: ['chih'], ranges: [[31, 33]] },
  { code: 'DUR', name: 'Durango', aliases: ['dgo'], ranges: [[34, 35]] },
  { code: 'GUA', name: 'Guanajuato', aliases: ['gto'], ranges: [[36, 38]] },
  { code: 'GRO', name: 'Guerrero', aliases: [], ranges: [[39, 41]] },
  { code: 'HID', name: 'Hidalgo', aliases: ['hgo'], ranges: [[42, 43]] },
  { code: 'JAL', name: 'Jalisco', aliases: ['jal'], ranges: [[44, 49]] },
  { code: 'MEX', name: 'Estado de México', aliases: ['edomex', 'edo mex', 'mexico', 'méxico'], ranges: [[50, 57]] },
  { code: 'MIC', name: 'Michoacán', aliases: ['michoacan de ocampo', 'mich'], ranges: [[58, 61]] },
  { code: 'MOR', name: 'Morelos', aliases: [], ranges: [[62, 62]] },
  { code: 'NAY', name: 'Nayarit', aliases: [], ranges: [[63, 63]] },
  { code: 'NLE', name: 'Nuevo León', aliases: ['nl'], ranges: [[64, 67]] },
  { code: 'OAX', name: 'Oaxaca', aliases: [], ranges: [[68, 71]] },
  { code: 'PUE', name: 'Puebla', aliases: [], ranges: [[72, 75]] },
  { code: 'QUE', name: 'Querétaro', aliases: ['qro', 'queretaro de arteaga'], ranges: [[76, 76]] },
  { code: 'ROO', name: 'Quintana Roo', aliases: ['q roo', 'qroo'], ranges: [[77, 77]] },
  { code: 'SLP', name: 'San Luis Potosí', aliases: [], ranges: [[78, 79]] },
  { code: 'SIN', name: 'Sinaloa', aliases: [], ranges: [[80, 82]] },
  { code: 'SON', name: 'Sonora', aliases: [], ranges: [[83, 85]] },
  { code: 'TAB', name: 'Tabasco', aliases: [], ranges: [[86, 86]] },
  { code: 'TAM', name: 'Tamaulipas', aliases: ['tamps'], ranges: [[87, 89]] },
  { code: 'TLA', name: 'Tlaxcala', aliases: ['tlax'], ranges: [[90, 90]] },
  { code: 'VER', name: 'Veracruz', aliases: ['veracruz de ignacio de la llave'], ranges: [[91, 96]] },
  { code: 'YUC', name: 'Yucatán', aliases: [], ranges: [[97, 97]] },
  { code: 'ZAC', name: 'Zacatecas', aliases: ['zac'], ranges: [[98, 99]] },
];

/** Minúsculas, sin acentos ni signos: base para comparar nombres de estado. */
export function slugText(s: unknown): string {
  return String(s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Estado de México a partir del CP (aproximado en fronteras; ver nota arriba). */
export function mxStateFromPostalCode(postalCode: unknown): MxState | null {
  const digits = String(postalCode ?? '').trim();
  if (!/^\d{5}$/.test(digits)) return null;
  const prefix = Number(digits.slice(0, 2));
  return MX_STATES.find((s) => s.ranges.some(([a, b]) => prefix >= a && prefix <= b)) ?? null;
}

/** Código de estado mexicano a partir de lo que escribió o eligió el comprador (código, nombre o alias). */
export function mxStateCodeFromName(name: unknown): string | null {
  const key = slugText(name);
  if (!key) return null;
  const hit = MX_STATES.find(
    (s) => s.code.toLowerCase() === key || slugText(s.name) === key || s.aliases.some((a) => slugText(a) === key),
  );
  return hit?.code ?? null;
}

/** Provincias de Costa Rica: el primer dígito del código postal es la provincia (exacto, no aproximado). */
export const CR_PROVINCES: Array<{ digit: string; code: string; name: string }> = [
  { digit: '1', code: 'SJ', name: 'San José' },
  { digit: '2', code: 'AL', name: 'Alajuela' },
  { digit: '3', code: 'CA', name: 'Cartago' },
  { digit: '4', code: 'HE', name: 'Heredia' },
  { digit: '5', code: 'GU', name: 'Guanacaste' },
  { digit: '6', code: 'PU', name: 'Puntarenas' },
  { digit: '7', code: 'LI', name: 'Limón' },
];

export function crProvinceFromPostalCode(postalCode: unknown): (typeof CR_PROVINCES)[number] | null {
  const digits = String(postalCode ?? '').trim();
  return /^[1-7]\d{4}$/.test(digits) ? (CR_PROVINCES.find((p) => p.digit === digits[0]) ?? null) : null;
}

/** Código de provincia a partir de lo que se escribió o eligió (código o nombre). */
export function crProvinceCodeFromName(name: unknown): string | null {
  const key = slugText(name);
  return CR_PROVINCES.find((p) => p.code.toLowerCase() === key || slugText(p.name) === key)?.code ?? null;
}

/** Cuántos dígitos lleva un teléfono nacional: 8 en Costa Rica, 10 en los demás (lo de siempre). */
export function phoneDigits(country: string | null | undefined): number {
  return String(country ?? '').trim().toUpperCase() === 'CR' ? 8 : 10;
}

/** Teléfono sin signos ni lada del país: "+506 8888-7777" → "88887777". */
export function nationalPhone(country: string | null | undefined, raw: unknown): string {
  return String(raw ?? '').replace(/\D/g, '').slice(-phoneDigits(country));
}
