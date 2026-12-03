import { STORE_CONFIG } from './config';

/**
 * Publica el tema de config.ts como variables CSS en :root para usarlas desde
 * Tailwind, p. ej. `bg-(--shop-surface)`, `text-(--shop-muted)` o
 * `border-(--shop-line)`. Se ejecuta al cargar el módulo (antes del primer
 * render), así que no hay parpadeo de colores.
 *
 * Solo hacen falta los 4 colores base (background, text, accent, primary): el
 * resto de los tonos (superficies, líneas, texto secundario) se derivan
 * mezclando fondo y texto, así que el mismo código sirve para tiendas claras y
 * oscuras. Cualquier tono se puede fijar a mano en `theme.colors`.
 */
type ThemeColors = {
  primary: string;
  accent: string;
  background: string;
  text: string;
  /** Tarjetas, modales y campos. Por defecto: blanco en tiendas claras, un poco más claro que el fondo en oscuras. */
  surface?: string;
  /** Texto sobre el color de acento. Por defecto: blanco. */
  onAccent?: string;
  /** Botones sólidos neutros. Por defecto: el color del texto. */
  ink?: string;
  danger?: string;
  success?: string;
  /** Color de los títulos grandes (encabezado de la tienda). Por defecto: el del texto. */
  heading?: string;
};
type ThemeUi = { borderRadius?: string; fontFamily?: string; headingFont?: string; headingGlow?: string; mode?: 'light' | 'dark' };

const { colors: rawColors, ui: rawUi } = STORE_CONFIG.theme as { colors: ThemeColors; ui: ThemeUi };
const colors = rawColors;
const ui = rawUi || {};

/** Luminancia aproximada (0–1) de un color #rgb/#rrggbb; null si no es hex. */
function luminance(hex: string): number | null {
  const m = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const isDark = ui.mode ? ui.mode === 'dark' : (luminance(colors.background) ?? 1) < 0.4;
const mix = (pct: number, a = 'var(--shop-text)', b = 'var(--shop-surface)') => `color-mix(in oklab, ${a} ${pct}%, ${b})`;

const shopThemeVars: Record<string, string> = {
  '--shop-primary': colors.primary,
  '--shop-accent': colors.accent,
  '--shop-bg': colors.background,
  '--shop-text': colors.text,
  '--shop-surface': colors.surface || (isDark ? mix(5, 'var(--shop-text)', 'var(--shop-bg)') : '#ffffff'),
  '--shop-surface-2': mix(isDark ? 7 : 5),
  '--shop-line': mix(isDark ? 16 : 12),
  '--shop-line-strong': mix(isDark ? 30 : 25),
  '--shop-muted': mix(isDark ? 68 : 62),
  '--shop-subtle': mix(isDark ? 48 : 42),
  '--shop-ink': colors.ink || colors.text,
  '--shop-on-ink': colors.background,
  '--shop-on-accent': colors.onAccent || '#ffffff',
  '--shop-danger': colors.danger || (isDark ? '#f87171' : '#dc2626'),
  '--shop-ok': colors.success || (isDark ? '#4ade80' : '#16a34a'),
  '--shop-radius': ui.borderRadius || '12px',
  '--shop-font': ui.fontFamily || "'Inter', sans-serif",
  '--shop-heading-font': ui.headingFont || ui.fontFamily || "'Inter', sans-serif",
  '--shop-heading': colors.heading || colors.text,
  '--shop-heading-glow': ui.headingGlow || 'none',
  '--shop-scheme': isDark ? 'dark' : 'light',
};

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  Object.entries(shopThemeVars).forEach(([name, value]) => root.style.setProperty(name, value));
}

export { shopThemeVars, isDark as shopIsDark };
