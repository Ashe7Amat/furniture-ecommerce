import { BRAND } from '../theme/brand.config';
import { esIdiomaValido, traducirCampoMueble } from '../i18n/traducciones';
import { tienePrecio, textoPrecio } from './format';
import { extraerMedidas } from './medidas';
import { urlDeFicha } from './datosEstructurados';

const PLANTILLAS_WHATSAPP = {
  es: {
    intro: (nombre, ref) => `Hola, me interesa "${nombre}"${ref}`,
    fallbackNombre: 'esta pieza',
    refLabel: 'Ref.',
    precio: 'Precio',
    medidas: 'Medidas',
  },
  ca: {
    intro: (nombre, ref) => `Hola, m'interessa "${nombre}"${ref}`,
    fallbackNombre: 'aquesta peça',
    refLabel: 'Ref.',
    precio: 'Preu',
    medidas: 'Mides',
  },
  en: {
    intro: (nombre, ref) => `Hello, I'm interested in "${nombre}"${ref}`,
    fallbackNombre: 'this piece',
    refLabel: 'Ref.',
    precio: 'Price',
    medidas: 'Dimensions',
  },
  fr: {
    intro: (nombre, ref) => `Bonjour, je suis intéressé(e) par « ${nombre} »${ref}`,
    fallbackNombre: 'cette pièce',
    refLabel: 'Réf.',
    precio: 'Prix',
    medidas: 'Dimensions',
  },
};

export const urlWhatsappPieza = (
  mueble,
  {
    telefono = BRAND.contacto.whatsapp ||
      (typeof import.meta !== 'undefined' ? import.meta.env?.VITE_WHATSAPP_TELEFONO : '') ||
      '',
    url,
    lang = 'es',
  } = {}
) => {
  const idioma = esIdiomaValido(lang) ? lang : 'es';
  const plantilla = PLANTILLAS_WHATSAPP[idioma];
  const nombre = traducirCampoMueble(mueble, 'nombre', idioma) || plantilla.fallbackNombre;
  const ref = mueble?.referencia ? ` (${plantilla.refLabel} ${mueble.referencia})` : '';
  const enlace =
    url ||
    (mueble?.id
      ? urlDeFicha(mueble)
      : typeof window !== 'undefined'
        ? window.location.href
        : BRAND.web);

  const medidasDirectas = typeof mueble?.medidas === 'string' ? mueble.medidas.trim() : '';
  const medidasDesc = extraerMedidas(mueble?.descripcion);
  const medidas =
    [medidasDirectas, medidasDesc].find((m) => m && m !== 'Medidas bajo consulta') || '';

  const lineas = [plantilla.intro(nombre, ref)];
  if (tienePrecio(mueble)) {
    lineas.push(`• ${plantilla.precio}: ${textoPrecio(mueble, idioma)}`);
  }
  if (medidas) {
    lineas.push(`• ${plantilla.medidas}: ${medidas}`);
  }
  lineas.push(enlace);

  const texto = lineas.join('\n');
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
