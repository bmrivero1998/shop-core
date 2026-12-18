import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useProjectConfig } from '../hooks/useProjectConfig';
import type { StoreAnnouncement } from '../interfaces/config.interface';

/**
 * Barra de anuncio fija arriba del sitio ("ENVÍO GRATIS en pedidos desde…").
 * Se prende y se escribe desde MetriTrak (Configuración de la tienda); si el
 * negocio no escribe mensaje, el backend arma uno con su envío gratis.
 *
 * Mientras se ve, publica su alto en la variable CSS `--lm-ann-h` (en <html>)
 * y empuja el contenido con padding-top en <body>, para que el Navbar fijo de
 * la landing pueda usar `top: var(--lm-ann-h, 0px)`.
 */
const DISMISS_KEY = 'metritrak_announcement_closed';

export function AnnouncementBar() {
  const { config } = useProjectConfig();
  const a: StoreAnnouncement | undefined = config?.text?.announcement;
  const message = a?.enabled ? (a.resolved_message ?? a.message ?? '').trim() : '';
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

  useEffect(() => () => { document.body.style.paddingTop = ''; }, []);

  if (!visible) return null;

  const style: React.CSSProperties = {};
  if (a?.background) style.background = a.background;
  if (a?.color) style.color = a.color;

  const link = a?.link_url
    ? a.link_url.startsWith('/')
      ? <Link to={a.link_url} className="lm-ann__link" style={a?.color ? { color: a.color } : undefined}>{a.link_label || 'Ver más'}</Link>
      : <a href={a.link_url} className="lm-ann__link" style={a?.color ? { color: a.color } : undefined} target="_blank" rel="noopener noreferrer">{a.link_label || 'Ver más'}</a>
    : null;

  const close = () => {
    try { sessionStorage.setItem(DISMISS_KEY, message); } catch { /* modo privado */ }
    setClosed(message);
  };

  return (
    <div ref={ref} className="lm-ann" role="region" aria-label="Anuncio de la tienda" style={style}>
      <p className="lm-ann__text">
        {message}
        {link && <> {link}</>}
      </p>
      <button type="button" className="lm-ann__close" onClick={close} aria-label="Cerrar anuncio" style={a?.color ? { color: a.color } : undefined}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export default AnnouncementBar;
