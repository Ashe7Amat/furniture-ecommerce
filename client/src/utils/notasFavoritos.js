import { BRAND } from '../theme/brand.config';

export const CLAVE_NOTAS_FAVORITOS = `${BRAND.idInterno}-fav-notas`;
export const MAX_LONGITUD_NOTA = 140;

const normalizarMapaNotas = (datos) => {
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return {};
  const resultado = {};
  for (const [id, valor] of Object.entries(datos)) {
    const clave = String(id).trim();
    if (!clave || typeof valor !== 'string') continue;
    const texto = valor.slice(0, MAX_LONGITUD_NOTA);
    if (texto.trim()) resultado[clave] = texto;
  }
  return resultado;
};

export const obtenerNotasFavoritos = () => {
  try {
    const raw = window.localStorage.getItem(CLAVE_NOTAS_FAVORITOS);
    if (!raw) return {};
    return normalizarMapaNotas(JSON.parse(raw));
  } catch {
    return {};
  }
};

export const guardarNotaFavorito = (id, nota) => {
  const clave = id != null ? String(id).trim() : '';
  const actuales = obtenerNotasFavoritos();
  if (!clave) return actuales;

  const texto = typeof nota === 'string' ? nota.slice(0, MAX_LONGITUD_NOTA) : '';
  const siguiente = { ...actuales };
  if (!texto.trim()) {
    delete siguiente[clave];
  } else {
    siguiente[clave] = texto;
  }

  try {
    if (Object.keys(siguiente).length === 0) {
      window.localStorage.removeItem(CLAVE_NOTAS_FAVORITOS);
    } else {
      window.localStorage.setItem(CLAVE_NOTAS_FAVORITOS, JSON.stringify(siguiente));
    }
  } catch {
    // Modo privado o almacenamiento lleno: no rompe la experiencia
  }
  return siguiente;
};

export const limpiarNotasFavoritos = () => {
  try {
    window.localStorage.removeItem(CLAVE_NOTAS_FAVORITOS);
  } catch {
    // Silencioso en modo privado
  }
};
