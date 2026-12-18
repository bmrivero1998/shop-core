import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { X } from 'lucide-react';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig, StoreAnnouncement } from '../interfaces/config.interface';

/**
 * Barra de anuncio fija arriba del sitio ("ENVÍO GRATIS en pedidos desde…").
 * Se prende y se escribe desde MetriTrak (Configuración de la tienda).
 *
 * Mientras se ve, publica su alto en la variable CSS `--lm-ann-h` (en <html>)
 * y empuja el contenido con padding-top en <body>, para que el header fijo o
 * sticky del sitio pueda usar `top: var(--lm-ann-h, 0px)`.
 *
 * Colores: los de MetriTrak si vienen; si no, los del tema de la tienda.
 */
const DISMISS_KEY = 'metritrak_announcement_closed';

// Una sola petición por carga de página (todas las instancias comparten la respuesta).
let configPromise: Promise<ProjectConfig | null> | null = null;
function loadConfig(): Promise<ProjectConfig | null> {
  if (!configPromise) {
    configPromise = axios
      .get(`${STORE_CONFIG.API_URL}/projects_config/${STORE_CONFIG.PROJECT_UUID}/config`)
      // El endpoint puede responder { success, data } o la config directa.
      .then(({ data }) => (data?.data ?? data ?? null) as ProjectConfig | null)
      .catch(() => null);
  }
  return configPromise;
}

export function AnnouncementBar() {
  const [a, setA] = useState<StoreAnnouncement | undefined>(undefined);
  const [closed, setClosed] = useState(() => {
    try { return sessionStorage.getItem(DISMISS_KEY) || ''; } catch { return ''; }
  });
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    loadConfig().then((cfg) => { if (alive) setA(cfg?.text?.announcement); });
    return () => { alive = false; };
  }, []);

  const message = a?.enabled ? (a.resolved_message ?? '').trim() : '';
  const visible = !!message && closed !== message;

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

  const { colors } = STORE_CONFIG.theme;
  const color = a?.color || colors.text;
  const style: React.CSSProperties = { background: a?.background || colors.accent, color };

  const label = a?.link_label || 'Ver más';
  const linkClass = 'ml-1.5 underline underline-offset-2 font-black hover:opacity-80';
  const link = a?.link_url
    ? a.link_url.startsWith('/')
      ? <Link to={a.link_url} className={linkClass} style={{ color }}>{label}</Link>
      : /^https?:\/\//i.test(a.link_url)
        ? <a href={a.link_url} className={linkClass} style={{ color }} target="_blank" rel="noopener noreferrer">{label}</a>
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
      className="fixed top-0 inset-x-0 z-[60] flex items-center justify-center min-h-[34px] px-10 py-1.5 font-sans"
      style={style}
    >
      <p className="m-0 text-center text-[11px] md:text-xs font-bold uppercase tracking-widest leading-snug">
        {message}
        {link}
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar anuncio"
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full opacity-80 hover:opacity-100 hover:bg-black/15 transition"
        style={{ color }}
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export default AnnouncementBar;
