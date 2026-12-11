import { BRAND } from '../theme/brand.config';

export const CLAVE_VISTOS = `${BRAND.idInterno}-vistos`;
export const MAX_VISTOS = 6;

const normalizarLista = (datos) => {
  if (!Array.isArray(datos)) return [];
  const unicos = [];
  for (const item of datos) {
    if (typeof item !== 'string' && typeof item !== 'number') continue;
    const id = String(item).trim();
    if (!id || unicos.includes(id)) continue;
    unicos.push(id);
    if (unicos.length >= MAX_VISTOS) break;
  }
  return unicos;
};

export const obtenerVistosRecientemente = () => {
  try {
    const raw = window.localStorage.getItem(CLAVE_VISTOS);
    if (!raw) return [];
    return normalizarLista(JSON.parse(raw));
  } catch {
    return [];
  }
};

export const registrarVistoRecientemente = (id) => {
  const limpio = id != null ? String(id).trim() : '';
  const actuales = obtenerVistosRecientemente();
  if (!limpio) return actuales;

  const siguiente = [limpio, ...actuales.filter((x) => x !== limpio)].slice(0, MAX_VISTOS);
  try {
    window.localStorage.setItem(CLAVE_VISTOS, JSON.stringify(siguiente));
  } catch {
    // Modo privado o almacenamiento lleno: no rompe la navegación
  }
  return siguiente;
};

export const limpiarVistosRecientemente = () => {
  try {
    window.localStorage.removeItem(CLAVE_VISTOS);
  } catch {
    // Silencioso en modo privado
  }
};
