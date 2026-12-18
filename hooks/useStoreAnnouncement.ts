import { useEffect, useState } from 'react';
import axios from 'axios';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig, StoreAnnouncement } from '../interfaces/config.interface';

/**
 * Lee la barra de anuncio de la configuración de la tienda.
 * Se pide una sola vez por carga de página (la promesa queda guardada), así
 * que montar la barra en varias páginas no repite la petición.
 */
let cached: Promise<StoreAnnouncement | null> | null = null;

function loadAnnouncement(): Promise<StoreAnnouncement | null> {
  if (!cached) {
    cached = axios
      .get(`${STORE_CONFIG.API_URL}/projects_config/${STORE_CONFIG.PROJECT_UUID}/config`)
      .then(({ data }) => {
        // El endpoint puede responder la config directa o envuelta en { success, data }.
        const cfg: ProjectConfig | undefined = data?.data ?? data;
        return cfg?.text?.announcement ?? null;
      })
      .catch(() => null);
  }
  return cached;
}

export function useStoreAnnouncement(): StoreAnnouncement | null {
  const [announcement, setAnnouncement] = useState<StoreAnnouncement | null>(null);
  useEffect(() => {
    let alive = true;
    loadAnnouncement().then((a) => { if (alive) setAnnouncement(a); });
    return () => { alive = false; };
  }, []);
  return announcement;
}
