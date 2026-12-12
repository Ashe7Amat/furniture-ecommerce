import { BRAND } from '../../theme/brand.config';
import { formatPrice } from '../../utils/format';
import { extraerMedidas } from '../../utils/medidas';
import { rutaMueble } from '../../utils/slugMueble';

export const formatearFichaParaCopiar = (mueble) => {
  if (!mueble || typeof mueble !== 'object') return '';

  const nombre = String(mueble.nombre || '').trim();
  const ref = String(mueble.referencia || '').trim();
  const lineas = [];

  if (nombre && ref) {
    lineas.push(`${nombre} (Ref. ${ref})`);
  } else if (nombre) {
    lineas.push(nombre);
  } else if (ref) {
    lineas.push(`Ref. ${ref}`);
  }

  const medidasDirectas = String(mueble.medidas || '').trim();
  const medidas = medidasDirectas || extraerMedidas(mueble.descripcion);
  if (medidas && medidas !== 'Medidas bajo consulta') {
    lineas.push(`Medidas: ${medidas}`);
  }

  if (Number(mueble.precio_venta) > 0) {
    const precio = formatPrice(mueble.precio_venta);
    if (precio !== null) lineas.push(`Precio: ${precio} €`);
  }

  if (Number(mueble.precio_alquiler_dia) > 0) {
    const alquiler = formatPrice(mueble.precio_alquiler_dia);
    if (alquiler !== null) lineas.push(`Alquiler: ${alquiler} €/día`);
  }

  const enlace = mueble.id ? `${BRAND.web}${rutaMueble(mueble)}` : BRAND.web;
  lineas.push(enlace);

  return lineas.join('\n');
};

export const formatearFichasEnLote = (muebles = []) => {
  if (!Array.isArray(muebles) || muebles.length === 0) return '';
  return muebles
    .map((m) => formatearFichaParaCopiar(m))
    .filter(Boolean)
    .join('\n\n---\n\n');
};

export const copiarTextoPortapapeles = async (texto) => {
  const contenido = String(texto ?? '');
  if (!contenido) return false;

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(contenido);
      return true;
    }
  } catch {
    // Fallback al textarea temporal si clipboard.writeText falla o no tiene permisos
  }

  if (typeof document === 'undefined' || !document.body) return false;

  const area = document.createElement('textarea');
  area.value = contenido;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.opacity = '0';
  area.style.pointerEvents = 'none';
  document.body.appendChild(area);
  area.select();

  let copiado = false;
  try {
    copiado = Boolean(document.execCommand?.('copy'));
  } catch {
    copiado = false;
  } finally {
    document.body.removeChild(area);
  }

  return copiado;
};
