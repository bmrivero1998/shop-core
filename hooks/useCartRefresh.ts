import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { STORE_CONFIG } from '../config';
import { useCart } from '../CartContext';
import { refreshCart, type FreshProduct } from '../utils/cartRefresh';
import { money } from '../utils/format';

/**
 * Al entrar al checkout trae los productos actuales y pone el carrito al día (precio, peso,
 * si se envía). Una sola vez por visita; si la red falla, se queda el carrito como estaba
 * (el servidor de todos modos cobra el precio vigente).
 */
export function useCartRefresh() {
  const { cart, replaceCart } = useCart();
  const [notices, setNotices] = useState<string[]>([]);
  const [ready, setReady] = useState(cart.length === 0);
  const done = useRef(false);

  useEffect(() => {
    if (done.current || cart.length === 0) { setReady(true); return; }
    // Una sola petición aunque React monte el efecto dos veces (modo estricto). El resultado se
    // aplica siempre: aplicar el refresco dos veces da lo mismo.
    done.current = true;
    axios
      .get(`${STORE_CONFIG.API_URL}/products/${STORE_CONFIG.PROJECT_UUID}`, { timeout: 15000 })
      .then((res) => {
        const list: FreshProduct[] = Array.isArray(res.data) ? res.data : res.data?.data || [];
        if (list.length === 0) return; // respuesta rara: no tocar el carrito
        const r = refreshCart(cart, list, money);
        if (r.changed) replaceCart(r.items);
        setNotices(r.notices);
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
    // Solo al montar: el carrito que se refresca es el que trajo el comprador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { notices, ready };
}
