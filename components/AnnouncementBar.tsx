import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import axios from 'axios';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig, StoreAnnouncement } from '../interfaces/config.interface';

/**
 * Barra de anuncio fija arriba del sitio ("ENVÍO GRATIS en pedidos desde…").
 * Se prende y se escribe desde MetriTrak (Configuración de la tienda); si el
 * negocio no escribe mensaje, el backend arma uno con su envío gratis.
 *
 * Mientras se ve, publica su alto en la variable CSS `--lm-ann-h` (en <html>)
 * y empuja el contenido con padding-top en <body>, para que el navbar fijo o
 * sticky del sitio pueda usar `top: var(--lm-ann-h, 0px)`.
 */
const DISMISS_KEY = 'metritrak_announcement_closed';

/** Una sola petición por carga de página (la comparten todos los montajes). */
let configPromise: Promise<ProjectConfig | null> | null = null;
function loadConfig(): Promise<ProjectConfig | null> {
  if (!configPromise) {
    configPromise = axios
      .get(`${STORE_CONFIG.API_URL}/projects_config/${STORE_CONFIG.PROJECT_UUID}/config`)
      // El endpoint puede venir envuelto en { success, data } o directo.
      .then(({ data }) => (data?.data ?? data) as ProjectConfig)
      .catch(() => {
        configPromise = null; // se reintenta en la siguiente navegación
        return null;
      });
  }
  return configPromise;
}

const isHex = (v?: string) => !!v && /^#[0-9a-f]{3,8}$/i.test(v.trim());

export function AnnouncementBar() {
  const [a, setA] = useState<StoreAnnouncement | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadConfig().then((cfg) => { if (alive) setA(cfg?.text?.announcement); });
    return () => { alive = false; };
  }, []);

  const message = a?.enabled ? (a.resolved_message ?? '').trim() : '';
  const [closed, setClosed] = useState(() => {
    try { return sessionStorage.getItem(DISMISS_KEY) || ''; } catch { return ''; }
  });
  const visible = !!message && closed !== message;
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const h = visible && ref.current ? ref.current.offsetHeight : 0;
      root.style.setProperty('--lm-ann-h', `${h}px`);
      document.body.style.paddingTop = h ? `${h}px` : '';
    };
    apply();
    if (!visible || !ref.current || typeof ResizeObserver === 'undefined') return () => apply();
    const ro = new ResizeObserver(apply);
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      root.style.setProperty('--lm-ann-h', '0px');
      document.body.style.paddingTop = '';
    };
  }, [visible, message]);

  if (!visible) return null;

  // Colores de MetriTrak si vienen; si no, los de la tienda (acento + blanco).
  const bg = isHex(a?.background) ? a!.background! : STORE_CONFIG.theme.colors.accent;
  const fg = isHex(a?.color) ? a!.color! : '#ffffff';

  const linkClass = 'ml-2 underline underline-offset-2 font-black whitespace-nowrap hover:opacity-80';
  const label = a?.link_label || 'Ver más';
  const link = a?.link_url
    ? a.link_url.startsWith('/')
      ? <Link to={a.link_url} className={linkClass} style={{ color: fg }}>{label}</Link>
      : /^https?:\/\//i.test(a.link_url)
        ? <a href={a.link_url} className={linkClass} style={{ color: fg }} target="_blank" rel="noopener noreferrer">{label}</a>
        : null
    : null;

  const close = () => {
    try { sessionStorage.setItem(DISMISS_KEY, message); } catch { /* modo privado */ }
    setClosed(message);
  };

  return (
    <div
      ref={ref}
      role="region"
      aria-label="Anuncio de la tienda"
      className="fixed top-0 inset-x-0 z-[60] flex items-center justify-center min-h-[36px] px-12 py-2 shadow-sm"
      style={{ backgroundColor: bg, color: fg, fontFamily: STORE_CONFIG.theme.ui.fontFamily }}
    >
      <p className="text-center text-[11px] md:text-xs font-bold uppercase tracking-widest leading-snug" style={{ color: fg, margin: 0 }}>
        {message}
        {link}
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar anuncio"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full transition hover:bg-black/10"
        style={{ color: fg }}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default AnnouncementBar;
