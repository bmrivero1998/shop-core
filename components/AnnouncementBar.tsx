import React, { useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import '../theme';
import { useProjectConfig } from '../hooks/useProjectConfig';
import type { StoreAnnouncement } from '../interfaces/config.interface';

/**
 * Barra de anuncio fija arriba del sitio ("ENVÍO GRATIS en pedidos desde…").
 * Se prende y se escribe desde MetriTrak (Configuración de la tienda); si el
 * negocio no escribe mensaje, el backend arma uno con su envío gratis.
 *
 * Mientras se ve, publica su alto en la variable CSS `--shop-ann-h` (en <html>)
 * para que el sitio recorra su navbar fijo: `top: var(--shop-ann-h, 0px)`.
 * Con `pushBody` (por defecto) también empuja <body> con padding-top; los
 * sitios que hacen scroll dentro de un <main> propio pasan `pushBody={false}`
 * y usan la variable en su layout.
 */
const DISMISS_KEY = 'metritrak_announcement_closed';

export function AnnouncementBar({ pushBody = true }: { pushBody?: boolean }) {
  const { config } = useProjectConfig();
  const a: StoreAnnouncement | undefined = config?.text?.announcement;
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
      root.style.setProperty('--shop-ann-h', `${h}px`);
      if (pushBody) document.body.style.paddingTop = h ? `${h}px` : '';
    };
    apply();
    const ro = visible && ref.current && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(apply) : null;
    if (ro && ref.current) ro.observe(ref.current);
    return () => {
      ro?.disconnect();
      root.style.setProperty('--shop-ann-h', '0px');
      if (pushBody) document.body.style.paddingTop = '';
    };
  }, [visible, message, pushBody]);

  if (!visible) return null;

  const style: React.CSSProperties = {};
  if (a?.background) style.background = a.background;
  if (a?.color) style.color = a.color;

  const linkClass = 'ml-1.5 whitespace-nowrap font-bold underline underline-offset-2 text-inherit hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current';
  const label = a?.link_label || 'Ver más';
  const link = a?.link_url
    ? a.link_url.startsWith('/')
      ? <Link to={a.link_url} className={linkClass} style={{ color: 'inherit' }}>{label}</Link>
      : /^https?:\/\//i.test(a.link_url)
        ? <a href={a.link_url} className={linkClass} style={{ color: 'inherit' }} target="_blank" rel="noopener noreferrer">{label}</a>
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
      style={style}
      className="shop-ann fixed inset-x-0 top-0 z-[40] flex min-h-[34px] items-center justify-center px-11 py-1.5 bg-(--shop-accent) text-(--shop-on-accent) font-(family-name:--shop-font) [text-shadow:none] animate-[shop-fade-in-down_0.3s_ease]"
    >
      <p className="m-0 text-center text-[0.8rem] font-semibold leading-snug tracking-wide text-inherit">
        {message}
        {link}
      </p>
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar anuncio"
        className="absolute right-2 top-1/2 grid h-[30px] w-[30px] -translate-y-1/2 place-items-center rounded-full text-inherit hover:bg-black/15 focus-visible:outline-2 focus-visible:outline-current"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default AnnouncementBar;
