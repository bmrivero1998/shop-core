import { useEffect, useState } from 'react';
import axios from 'axios';
import { STORE_CONFIG } from '../config';
import type { ProjectConfig } from '../interfaces/config.interface';

// Una sola petición por carga de página, compartida por tienda, carrito y checkout.
let cache: Promise<ProjectConfig> | null = null;

export function loadProjectConfig(): Promise<ProjectConfig> {
  if (!cache) {
    cache = axios
      .get(`${STORE_CONFIG.API_URL}/projects_config/${STORE_CONFIG.PROJECT_UUID}/config`)
      .then((r) => r.data as ProjectConfig)
      .catch((e) => { cache = null; throw e; });
  }
  return cache;
}

export function useProjectConfig() {
  const [config, setConfig] = useState<ProjectConfig | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    loadProjectConfig()
      .then((c) => alive && setConfig(c))
      .catch(() => undefined)
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);
  return { config, loading };
}
