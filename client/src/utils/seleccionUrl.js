const MAX_SELECCION = 50;
const ID_SEGURO_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const esUuidSeleccion = (valor) =>
  typeof valor === 'string' && UUID_REGEX.test(valor.trim());

const extraerId = (item) => {
  const crudo = typeof item === 'string' ? item : item?.id;
  if (typeof crudo !== 'string') return '';
  const limpio = crudo.trim();
  return ID_SEGURO_REGEX.test(limpio) ? limpio : '';
};

export const normalizarIdsSeleccion = (items = []) => {
  if (!Array.isArray(items)) return [];
  const vistos = new Set();
  const resultado = [];
  for (const item of items) {
    const id = extraerId(item);
    if (!id || vistos.has(id)) continue;
    vistos.add(id);
    resultado.push(id);
    if (resultado.length >= MAX_SELECCION) break;
  }
  return resultado;
};

export const parsearSeleccionUrl = (entrada) => {
  if (!entrada) return [];
  let crudo = '';
  if (typeof entrada === 'string') {
    const texto = entrada.trim();
    if (texto.startsWith('?') || texto.includes('seleccion=')) {
      crudo = new URLSearchParams(texto.startsWith('?') ? texto : `?${texto}`).get('seleccion') || '';
    } else {
      crudo = texto;
    }
  } else if (typeof entrada.get === 'function') {
    crudo = entrada.get('seleccion') || '';
  }
  if (!crudo) return [];
  return normalizarIdsSeleccion(crudo.split(','));
};

export const construirRutaSeleccion = (items = []) => {
  const ids = normalizarIdsSeleccion(items);
  if (ids.length === 0) return '/catalogo';
  return `/catalogo?seleccion=${ids.join(',')}`;
};

export const construirUrlSeleccion = (items = [], origin) => {
  const base =
    typeof origin === 'string'
      ? origin
      : typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : '';
  return `${base.replace(/\/+$/, '')}${construirRutaSeleccion(items)}`;
};
