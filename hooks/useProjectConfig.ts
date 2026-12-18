import { useEffect, useState } from 'react';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig } from '../interfaces/config.interface';

/**
 * Configuración pública de la tienda (GET /projects_config/:uuid/config).
 * Se pide UNA vez por carga de página y se comparte entre componentes; si falla
 * se queda en null (la barra de anuncio simplemente no aparece).
 */
let cache: Promise<ProjectConfig | null> | null = null;

export function loadProjectConfig(): Promise<ProjectConfig | null> {
  if (!cache) {
    // fetch (no axios): la barra se monta en todas las páginas del sitio y así no carga axios en la portada.
    cache = fetch(`${STORE_CONFIG.API_URL}/projects_config/${STORE_CONFIG.PROJECT_UUID}/config`)
      .then((res) => (res.ok ? res.json() : null))
      // El endpoint puede responder la config directa o envuelta en { success, data }.
      .then((data) => ((data && typeof data === 'object' && 'data' in data && data.data) ? data.data : data) as ProjectConfig | null)
      .catch(() => null);
  }
  return cache;
}

export function useProjectConfig(): { config: ProjectConfig | null } {
  const [config, setConfig] = useState<ProjectConfig | null>(null);
  useEffect(() => {
    let alive = true;
    loadProjectConfig().then((c) => { if (alive) setConfig(c); });
    return () => { alive = false; };
  }, []);
  return { config };
}
