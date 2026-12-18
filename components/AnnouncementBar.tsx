import { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { STORE_CONFIG } from '../config';
import { useStoreAnnouncement } from '../hooks/useStoreAnnouncement';

const colors = STORE_CONFIG.theme.colors;
const DISMISS_KEY = 'metritrak_announcement_closed';

/**
 * Barra de anuncio fija arriba del sitio ("ENVÍO GRATIS en pedidos desde…").
 * Se prende y se escribe desde MetriTrak (Configuración de la tienda).
 *
 * Mientras se ve, publica su alto en la variable CSS `--lm-ann-h` (en <html>)
 * y empuja el contenido con padding-top en <body>; el navbar fijo/sticky del
 * sitio usa `top: var(--lm-ann-h, 0px)` para quedar debajo de ella.
 */
export function AnnouncementBar() {
  const a = useStoreAnnouncement();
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

  // Colores elegidos en MetriTrak; vacío = colores de la tienda.
  const bg = a?.background || colors.accent;
  const fg = a?.color || colors.text;

  const linkClass = 'ml-1.5 underline underline-offset-2 font-bold whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';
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
      className="fixed top-0 inset-x-0 z-[1001] flex items-center justify-center min-h-[34px] px-10 py-1.5"
      style={{ backgroundColor: bg, color: fg }}
    >
      <p className="m-0 text-xs md:text-[13px] font-semibold tracking-wide text-center leading-snug">
        {message}
        {link}
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar anuncio"
        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 flex items-center justify-center rounded-full bg-transparent hover:bg-black/10 transition-colors"
        style={{ color: fg }}
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default AnnouncementBar;
