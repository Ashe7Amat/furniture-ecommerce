import { BRAND } from '../theme/brand.config';
import { esIdiomaValido, traducirCampoMueble } from '../i18n/traducciones';
import { formatPrice, tienePrecio, textoPrecio } from './format';
import { extraerMedidas } from './medidas';
import { urlDeFicha } from './datosEstructurados';

const telefonoPorDefecto = () =>
  BRAND.contacto.whatsapp ||
  (typeof import.meta !== 'undefined' ? import.meta.env?.VITE_WHATSAPP_TELEFONO : '') ||
  '';

const construirUrlWhatsapp = (lineas, telefono) => {
  const texto = lineas.join('\n');
  const telLimpio = String(telefono || '').replace(/[^\d]/g, '');
  const base = telLimpio ? `https://wa.me/${telLimpio}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(texto)}`;
};

const PLANTILLAS_WHATSAPP = {
  es: {
    intro: (nombre, ref) => `Hola, me interesa "${nombre}"${ref}`,
    fallbackNombre: 'esta pieza',
    refLabel: 'Ref.',
    precio: 'Precio',
    medidas: 'Medidas',
    dia: 'día',
    cestaIntro: 'Hola, quiero consultar por esta cesta:',
    cestaVacia: 'Hola, quiero consultar por un pedido.',
    compra: 'Compra',
    alquiler: 'Alquiler',
    totalEstimado: 'Subtotal estimado',
    seleccionIntro: (n) => `Hola, comparto esta selección de ${n} ${n === 1 ? 'pieza' : 'piezas'}:`,
    seleccionVacia: 'Hola, quiero consultar por una selección de piezas.',
    enlaceSeleccion: 'Enlace de selección',
    rodajeIntro: 'Hola, solicito presupuesto de rodaje para estas piezas:',
    rodajeFechas: 'Fechas',
    rodajeFechasPorConcretar: 'Por concretar',
    rodajeProductora: 'Productora / Estudio',
    rodajeContacto: 'Contacto',
    rodajeTotal: 'Total estimado alquiler',
    rodajeNotas: 'Notas',
    piezaFallback: 'Pieza',
  },
  ca: {
    intro: (nombre, ref) => `Hola, m'interessa "${nombre}"${ref}`,
    fallbackNombre: 'aquesta peça',
    refLabel: 'Ref.',
    precio: 'Preu',
    medidas: 'Mides',
    dia: 'dia',
    cestaIntro: 'Hola, vull consultar per aquesta cistella:',
    cestaVacia: 'Hola, vull consultar per una comanda.',
    compra: 'Compra',
    alquiler: 'Lloguer',
    totalEstimado: 'Subtotal estimat',
    seleccionIntro: (n) => `Hola, comparteixo aquesta selecció de ${n} ${n === 1 ? 'peça' : 'peces'}:`,
    seleccionVacia: 'Hola, vull consultar per una selecció de peces.',
    enlaceSeleccion: 'Enllaç de selecció',
    rodajeIntro: 'Hola, sol·licito pressupost de rodatge per a aquestes peces:',
    rodajeFechas: 'Dates',
    rodajeFechasPorConcretar: 'Per concretar',
    rodajeProductora: 'Productora / Estudi',
    rodajeContacto: 'Contacte',
    rodajeTotal: 'Total estimat lloguer',
    rodajeNotas: 'Notes',
    piezaFallback: 'Peça',
  },
  en: {
    intro: (nombre, ref) => `Hello, I'm interested in "${nombre}"${ref}`,
    fallbackNombre: 'this piece',
    refLabel: 'Ref.',
    precio: 'Price',
    medidas: 'Dimensions',
    dia: 'day',
    cestaIntro: 'Hello, I would like to ask about this bag:',
    cestaVacia: 'Hello, I would like to ask about an order.',
    compra: 'Purchase',
    alquiler: 'Rental',
    totalEstimado: 'Estimated subtotal',
    seleccionIntro: (n) => `Hello, I am sharing this selection of ${n} ${n === 1 ? 'piece' : 'pieces'}:`,
    seleccionVacia: 'Hello, I would like to inquire about a piece selection.',
    enlaceSeleccion: 'Selection link',
    rodajeIntro: 'Hello, I would like a shoot quote for these pieces:',
    rodajeFechas: 'Dates',
    rodajeFechasPorConcretar: 'To be confirmed',
    rodajeProductora: 'Production / Studio',
    rodajeContacto: 'Contact',
    rodajeTotal: 'Estimated rental total',
    rodajeNotas: 'Notes',
    piezaFallback: 'Piece',
  },
  fr: {
    intro: (nombre, ref) => `Bonjour, je suis intéressé(e) par « ${nombre} »${ref}`,
    fallbackNombre: 'cette pièce',
    refLabel: 'Réf.',
    precio: 'Prix',
    medidas: 'Dimensions',
    dia: 'jour',
    cestaIntro: 'Bonjour, je souhaite demander des renseignements pour ce panier :',
    cestaVacia: 'Bonjour, je souhaite demander des renseignements pour une commande.',
    compra: 'Achat',
    alquiler: 'Location',
    totalEstimado: 'Sous-total estimé',
    seleccionIntro: (n) => `Bonjour, je partage cette sélection de ${n} ${n === 1 ? 'pièce' : 'pièces'} :`,
    seleccionVacia: 'Bonjour, je souhaite demander des renseignements pour une sélection de pièces.',
    enlaceSeleccion: 'Lien de sélection',
    rodajeIntro: 'Bonjour, je demande un devis de tournage pour ces pièces :',
    rodajeFechas: 'Dates',
    rodajeFechasPorConcretar: 'À confirmer',
    rodajeProductora: 'Production / Studio',
    rodajeContacto: 'Contact',
    rodajeTotal: 'Total location estimé',
    rodajeNotas: 'Notes',
    piezaFallback: 'Pièce',
  },
};

export const urlWhatsappPieza = (
  mueble,
  {
    telefono = telefonoPorDefecto(),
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

  return construirUrlWhatsapp(lineas, telefono);
};

export const urlWhatsappCesta = (
  cartItems = [],
  {
    telefono = telefonoPorDefecto(),
    lang = 'es',
    cartTotal = 0,
    hayLineasSinPrecio = false,
  } = {}
) => {
  const idioma = esIdiomaValido(lang) ? lang : 'es';
  const plantilla = PLANTILLAS_WHATSAPP[idioma];
  const items = Array.isArray(cartItems) ? cartItems.filter(Boolean) : [];
  if (items.length === 0) {
    return construirUrlWhatsapp([plantilla.cestaVacia], telefono);
  }

  const lineas = [plantilla.cestaIntro];
  for (const item of items) {
    const nombre = traducirCampoMueble(item, 'nombre', idioma) || plantilla.piezaFallback;
    const ref = item.referencia ? ` [${plantilla.refLabel} ${item.referencia}]` : '';
    const cantidad = Math.max(1, Number(item.cantidad) || 1);
    const modalidad = item.modalidad === 'alquiler' ? plantilla.alquiler : plantilla.compra;
    const precioNum = Number(item.precio);
    const precioTexto =
      precioNum > 0
        ? ` — ${formatPrice(precioNum)} €${item.modalidad === 'alquiler' ? `/${plantilla.dia}` : ''}`
        : '';
    const fichaId = item.productId || item.id;
    const enlace = fichaId ? urlDeFicha({ id: fichaId, nombre: item.nombre || nombre }) : BRAND.web;
    lineas.push(`• ${nombre}${ref} x${cantidad} (${modalidad})${precioTexto} · ${enlace}`);
  }

  if (!hayLineasSinPrecio && Number(cartTotal) > 0) {
    lineas.push(`${plantilla.totalEstimado}: ${formatPrice(cartTotal)} €`);
  }

  return construirUrlWhatsapp(lineas, telefono);
};

export const urlWhatsappSeleccion = (
  muebles = [],
  {
    telefono = telefonoPorDefecto(),
    lang = 'es',
    ocultarPrecios = false,
    urlSeleccion = '',
  } = {}
) => {
  const idioma = esIdiomaValido(lang) ? lang : 'es';
  const plantilla = PLANTILLAS_WHATSAPP[idioma];
  const lista = Array.isArray(muebles) ? muebles.filter(Boolean) : [];
  if (lista.length === 0) {
    return construirUrlWhatsapp([plantilla.seleccionVacia], telefono);
  }

  const lineas = [plantilla.seleccionIntro(lista.length)];
  for (const m of lista) {
    const nombre = traducirCampoMueble(m, 'nombre', idioma) || plantilla.piezaFallback;
    const ref = m.referencia ? ` [${plantilla.refLabel} ${m.referencia}]` : '';
    const precioTexto = !ocultarPrecios && tienePrecio(m) ? ` — ${textoPrecio(m, idioma)}` : '';
    const enlace = m.id ? urlDeFicha(m) : BRAND.web;
    lineas.push(`• ${nombre}${ref}${precioTexto} · ${enlace}`);
  }

  if (urlSeleccion) {
    lineas.push(`${plantilla.enlaceSeleccion}: ${urlSeleccion}`);
  }

  return construirUrlWhatsapp(lineas, telefono);
};

export const urlWhatsappRodaje = ({
  piezas = [],
  nombre = '',
  productora = '',
  fechaInicio = '',
  fechaFin = '',
  notas = '',
  resumen = null,
  telefono = telefonoPorDefecto(),
  lang = 'es',
} = {}) => {
  const idioma = esIdiomaValido(lang) ? lang : 'es';
  const plantilla = PLANTILLAS_WHATSAPP[idioma];
  const lista = Array.isArray(piezas) ? piezas.filter(Boolean) : [];

  const nombreLimpio = String(nombre ?? '').trim();
  const productoraLimpio = String(productora ?? '').trim();
  const notasLimpio = String(notas ?? '').trim();

  const lineas = [plantilla.rodajeIntro];
  if (nombreLimpio) {
    lineas.push(`${plantilla.rodajeContacto}: ${nombreLimpio}`);
  }
  if (productoraLimpio) {
    lineas.push(`${plantilla.rodajeProductora}: ${productoraLimpio}`);
  }
  const fechasTexto =
    fechaInicio && fechaFin
      ? `${fechaInicio} → ${fechaFin}${resumen?.dias > 0 ? ` (${resumen.dias})` : ''}`
      : plantilla.rodajeFechasPorConcretar;
  lineas.push(`${plantilla.rodajeFechas}: ${fechasTexto}`);

  for (const p of lista) {
    const titulo = traducirCampoMueble(p, 'nombre', idioma) || plantilla.piezaFallback;
    const ref = p.referencia ? ` [${plantilla.refLabel} ${p.referencia}]` : '';
    const precioDia = Number(p.precio_alquiler_dia);
    const precioTexto = precioDia > 0 ? ` — ${formatPrice(precioDia)} €/${plantilla.dia}` : '';
    const enlace = p.id ? ` · ${urlDeFicha(p)}` : '';
    lineas.push(`• ${titulo}${ref}${precioTexto}${enlace}`);
  }

  if (resumen?.totalEstimado > 0) {
    lineas.push(`${plantilla.rodajeTotal}: ${formatPrice(resumen.totalEstimado)} €`);
  }
  if (notasLimpio) {
    lineas.push(`${plantilla.rodajeNotas}: ${notasLimpio}`);
  }

  return construirUrlWhatsapp(lineas, telefono);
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
