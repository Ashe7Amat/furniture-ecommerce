import { BRAND } from '../theme/brand.config';

export const urlWhatsappPieza = (
  mueble,
  { telefono = BRAND.contacto.whatsapp || (typeof import.meta !== 'undefined' ? import.meta.env?.VITE_WHATSAPP_TELEFONO : '') || '', url } = {}
) => {
  const enlace = url || (typeof window !== 'undefined' ? window.location.href : `${BRAND.web}/mueble/${mueble?.id || ''}`);
  const ref = mueble?.referencia ? ` (Ref. ${mueble.referencia})` : '';
  const texto = `Hola, me interesa "${mueble?.nombre || 'esta pieza'}"${ref}: ${enlace}`;
  const telLimpio = String(telefono || '').replace(/[^\d]/g, '');
  const base = telLimpio ? `https://wa.me/${telLimpio}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(texto)}`;
};

export const compartirPieza = async ({ titulo, texto, url } = {}) => {
  const enlace = url || (typeof window !== 'undefined' ? window.location.href : '');
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: titulo, text: texto, url: enlace });
      return 'compartido';
    }
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(enlace);
      return 'copiado';
    }
    return 'error';
  } catch {
    return 'error';
  }
};
