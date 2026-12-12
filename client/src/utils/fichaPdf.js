import { BRAND } from '../theme/brand.config';
import { textoPrecio } from './format';
import { extraerMedidas } from './medidas';
import { calcularPasoMinimo } from './pasoMinimo';
import { urlDeFicha } from './datosEstructurados';
import { trazadoQr } from './qr';
import { descargarArchivo } from './descargarArchivo';
import {
  traducir,
  traducirCampoMueble,
  esIdiomaValido,
  IDIOMA_DEFECTO
} from '../i18n/traducciones';

const LOCALES_FECHA = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB', fr: 'fr-FR' };

const escaparHtml = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const urlSegura = (url) => {
  const texto = String(url || '').trim();
  return /^https?:\/\//i.test(texto) || (texto.startsWith('/') && !texto.startsWith('//'))
    ? escaparHtml(texto)
    : '';
};

const estadoEtiqueta = (mueble, t) => {
  if (mueble?.estado === 'vendido') return t('product.vendido');
  if (mueble?.estado === 'alquilado') return t('product.actualmenteAlquilado');
  const stock = mueble?.stock != null ? Number(mueble.stock) : 1;
  if (stock <= 0) return t('product.agotado');
  if (stock > 1) return t('product.disponibleUnidades', { count: stock });
  return t('product.disponible');
};

export const generarHtmlFichaPdf = (mueble, brand = BRAND, opciones = {}) => {
  const marca = brand || BRAND;
  const pieza = mueble && typeof mueble === 'object' ? mueble : {};
  const { ocultarPrecios = false, lang: langOpcion } = opciones || {};
  const lang = esIdiomaValido(langOpcion) ? langOpcion : IDIOMA_DEFECTO;
  const t = (clave, vars) => traducir(lang, clave, vars);

  const nombre = traducirCampoMueble(pieza, 'nombre', lang) || t('dossier.pieza');
  const categoria = traducirCampoMueble(pieza, 'categoria', lang);
  const descripcion = traducirCampoMueble(pieza, 'descripcion', lang);
  const material = traducirCampoMueble(pieza, 'material', lang);
  const epoca = traducirCampoMueble(pieza, 'epoca', lang);
  const medidas = String(pieza.medidas || '').trim() || extraerMedidas(pieza.descripcion);
  const pasoMinimo = calcularPasoMinimo(pieza.medidas, pieza.descripcion);
  const estado = estadoEtiqueta(pieza, t);
  const fecha = new Date().toLocaleDateString(LOCALES_FECHA[lang], {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const urlFicha = pieza.id ? urlDeFicha(pieza) : marca.web || BRAND.web;
  const { tamano: qrModulos, d: qrPath } = trazadoQr(urlFicha);
  const qrLado = qrModulos + 8;

  const imagenesValidas = (Array.isArray(pieza.imagenes) ? pieza.imagenes : [])
    .map(urlSegura)
    .filter(Boolean)
    .slice(0, 4);
  const fotoPrincipal = imagenesValidas[0] || '';
  const fotosSecundarias = imagenesValidas.slice(1);

  const contactoPartes = [
    marca.contacto?.direccion,
    [marca.contacto?.codigoPostal, marca.contacto?.ciudad].filter(Boolean).join(' '),
    marca.contacto?.email,
    marca.dominio || marca.web
  ]
    .filter(Boolean)
    .map(escaparHtml);

  const filasDetalle = [
    pieza.referencia
      ? `<div class="spec-row"><dt>${escaparHtml(t('product.fichaPdfReferencia'))}</dt><dd class="mono">${escaparHtml(pieza.referencia)}</dd></div>`
      : '',
    categoria
      ? `<div class="spec-row"><dt>${escaparHtml(t('product.fichaPdfCategoria'))}</dt><dd>${escaparHtml(categoria)}</dd></div>`
      : '',
    `<div class="spec-row"><dt>${escaparHtml(t('product.fichaPdfEstado'))}</dt><dd>${escaparHtml(estado)}</dd></div>`,
    !ocultarPrecios
      ? `<div class="spec-row"><dt>${escaparHtml(t('product.fichaPdfPrecio'))}</dt><dd class="precio">${escaparHtml(textoPrecio(pieza, lang))}</dd></div>`
      : '',
    `<div class="spec-row"><dt>${escaparHtml(t('dossier.medidas').replace(/:$/, ''))}</dt><dd>${escaparHtml(medidas)}</dd></div>`,
    pasoMinimo
      ? `<div class="spec-row"><dt>${escaparHtml(t('product.pasoMinimo').replace(/:$/, ''))}</dt><dd>${escaparHtml(t('product.pasoMinimoValor', { cm: pasoMinimo }))}</dd></div>`
      : '',
    material
      ? `<div class="spec-row"><dt>${escaparHtml(t('dossier.material').replace(/:$/, ''))}</dt><dd>${escaparHtml(material)}</dd></div>`
      : '',
    epoca
      ? `<div class="spec-row"><dt>${escaparHtml(t('product.epoca').replace(/:$/, ''))}</dt><dd>${escaparHtml(epoca)}</dd></div>`
      : ''
  ]
    .filter(Boolean)
    .join('');

  const galeriaSecundariaHtml =
    fotosSecundarias.length > 0
      ? `<div class="thumbs">${fotosSecundarias
          .map(
            (src, idx) =>
              `<img src="${src}" alt="${escaparHtml(t('product.fotoDeTotal', { nombre, n: idx + 2, total: imagenesValidas.length }))}" />`
          )
          .join('')}</div>`
      : '';

  const descripcionHtml = descripcion
    ? `<section class="descripcion"><h2>${escaparHtml(t('product.fichaPdfDescripcion'))}</h2><p>${escaparHtml(descripcion)}</p></section>`
    : '';

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escaparHtml(nombre)} · ${escaparHtml(t('product.fichaPdfTitulo'))} · ${escaparHtml(marca.nombre)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Georgia, serif; color: #2b231d; margin: 0; padding: 24px; background: #fff; }
    .sheet { max-width: 780px; margin: 0 auto; }
    header { border-bottom: 2px solid #2b231d; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .brand-title { margin: 0; font-size: 22px; letter-spacing: 0.02em; }
    .brand-sub { margin: 4px 0 0; font-size: 12px; color: #6e5f54; font-family: sans-serif; }
    .sheet-meta { text-align: right; font-family: sans-serif; font-size: 11px; color: #6e5f54; }
    .sheet-tag { margin: 0 0 2px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.08em; color: #2b231d; }
    .layout { display: grid; grid-template-columns: 1.05fr 1fr; gap: 22px; align-items: start; }
    .hero-img { width: 100%; aspect-ratio: 4 / 5; object-fit: cover; border-radius: 6px; border: 1px solid #e2dcd0; display: block; background: #f5f2ec; }
    .sin-foto { width: 100%; aspect-ratio: 4 / 5; border-radius: 6px; border: 1px solid #e2dcd0; background: #f5f2ec; display: flex; align-items: center; justify-content: center; font-family: sans-serif; font-size: 13px; color: #857468; }
    .thumbs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 8px; }
    .thumbs img { width: 100%; aspect-ratio: 1 / 1; object-fit: cover; border-radius: 4px; border: 1px solid #e2dcd0; display: block; background: #f5f2ec; }
    .eyebrow { margin: 0 0 4px; font-family: sans-serif; font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #857468; }
    .piece-title { margin: 0 0 14px; font-size: 24px; line-height: 1.2; }
    dl.specs { margin: 0; border-top: 1px solid #e2dcd0; }
    .spec-row { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #e2dcd0; font-family: sans-serif; font-size: 13px; }
    .spec-row dt { color: #6e5f54; font-weight: 600; }
    .spec-row dd { margin: 0; text-align: right; color: #2b231d; }
    .spec-row dd.mono { font-family: monospace; }
    .spec-row dd.precio { font-weight: 700; font-size: 15px; }
    .descripcion { margin-top: 18px; padding-top: 14px; border-top: 1px solid #e2dcd0; }
    .descripcion h2 { margin: 0 0 6px; font-family: sans-serif; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: #6e5f54; }
    .descripcion p { margin: 0; font-family: sans-serif; font-size: 13px; line-height: 1.55; color: #3e322a; white-space: pre-line; }
    footer { margin-top: 24px; padding-top: 14px; border-top: 1px solid #e2dcd0; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .contact-block { font-family: sans-serif; font-size: 11px; color: #54473e; line-height: 1.5; }
    .contact-block strong { display: block; font-size: 12px; color: #2b231d; margin-bottom: 2px; }
    .qr-box { display: flex; align-items: center; gap: 10px; }
    .qr-caption { font-family: sans-serif; font-size: 11px; color: #6e5f54; max-width: 140px; text-align: right; }
    .qr-bg { fill: #fff; }
    .qr-fg { fill: #2b231d; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="sheet">
    <header>
      <div>
        <h1 class="brand-title">${escaparHtml(marca.nombre)}</h1>
        ${marca.eslogan ? `<p class="brand-sub">${escaparHtml(marca.eslogan)}</p>` : ''}
      </div>
      <div class="sheet-meta">
        <p class="sheet-tag">${escaparHtml(t('product.fichaPdfTitulo'))}</p>
        <p>${escaparHtml(t('product.fichaPdfGeneradaEl', { fecha }))}</p>
      </div>
    </header>

    <main class="layout">
      <div class="media-col">
        ${fotoPrincipal ? `<img class="hero-img" src="${fotoPrincipal}" alt="${escaparHtml(nombre)}" />` : `<div class="sin-foto">${escaparHtml(t('dossier.sinFoto'))}</div>`}
        ${galeriaSecundariaHtml}
      </div>

      <div class="info-col">
        ${categoria ? `<p class="eyebrow">${escaparHtml(categoria)}</p>` : ''}
        <h2 class="piece-title">${escaparHtml(nombre)}</h2>
        <dl class="specs">${filasDetalle}</dl>
        ${descripcionHtml}
      </div>
    </main>

    <footer>
      <div class="contact-block">
        <strong>${escaparHtml(t('product.fichaPdfContacto'))}</strong>
        <span>${contactoPartes.join(' · ')}</span>
      </div>
      <div class="qr-box">
        <span class="qr-caption">${escaparHtml(t('product.fichaPdfEscaneaQr'))}</span>
        <svg width="78" height="78" viewBox="-4 -4 ${qrLado} ${qrLado}" shape-rendering="crispEdges" role="img" aria-label="${escaparHtml(t('product.qrFichaAria', { nombre }))}" data-qr="${escaparHtml(urlFicha)}">
          <rect class="qr-bg" x="-4" y="-4" width="${qrLado}" height="${qrLado}" />
          <path class="qr-fg" d="${qrPath}" />
        </svg>
      </div>
    </footer>
  </div>
</body>
</html>`;
};

export const abrirFichaPdf = (mueble, brand = BRAND, opciones = {}) => {
  const marca = brand || BRAND;
  const html = generarHtmlFichaPdf(mueble, marca, opciones);
  const ventana = typeof window !== 'undefined' ? window.open('', '_blank') : null;
  if (ventana && ventana.document) {
    ventana.document.open();
    ventana.document.write(html);
    ventana.document.close();
    ventana.focus?.();
    ventana.print?.();
    return 'impreso';
  }
  const refSlug = String(mueble?.referencia || mueble?.id || marca.idInterno || 'pieza')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-');
  descargarArchivo(new Blob([html], { type: 'text/html;charset=utf-8' }), `ficha-${refSlug}.html`);
  return 'descargado';
};
