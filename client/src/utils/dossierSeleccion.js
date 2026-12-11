import { BRAND } from '../theme/brand.config';
import { textoPrecio } from './format';
import { extraerMedidas } from './medidas';
import { descargarArchivo } from './descargarArchivo';
import { traducir, esIdiomaValido, IDIOMA_DEFECTO } from '../i18n/traducciones';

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
  return /^https?:\/\//i.test(texto) || texto.startsWith('/') ? escaparHtml(texto) : '';
};

export const generarHtmlDossier = (muebles = [], brand = BRAND, opciones = {}) => {
  const marca = brand || BRAND;
  const { ocultarPrecios = false, nombreProyecto = '', notas = {}, lang: langOpcion } = opciones || {};
  const lang = esIdiomaValido(langOpcion) ? langOpcion : IDIOMA_DEFECTO;
  const t = (clave, vars) => traducir(lang, clave, vars);
  const proyectoLimpio = typeof nombreProyecto === 'string' ? nombreProyecto.trim() : '';
  const mapaNotas = notas && typeof notas === 'object' ? notas : {};
  const fecha = new Date().toLocaleDateString(LOCALES_FECHA[lang], {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const tarjetas = (Array.isArray(muebles) ? muebles : []).map((m) => {
    const img = urlSegura(m?.imagenes?.[0]);
    const medidas = m?.medidas?.trim() || extraerMedidas(m?.descripcion);
    const ref = m?.referencia ? `<p class="ref">${escaparHtml(t('dossier.ref'))} ${escaparHtml(m.referencia)}</p>` : '';
    const cat = m?.categoria ? `<p class="cat">${escaparHtml(m.categoria)}</p>` : '';
    const precioHtml = ocultarPrecios ? '' : `<p class="precio">${escaparHtml(textoPrecio(m || {}, lang))}</p>`;
    const mat = m?.material?.trim() ? `<p class="meta"><strong>${escaparHtml(t('dossier.material'))}</strong> ${escaparHtml(m.material)}</p>` : '';
    const notaRaw = m?.id != null ? mapaNotas[m.id] : '';
    const notaLimpia = typeof notaRaw === 'string' ? notaRaw.trim() : '';
    const notaHtml = notaLimpia ? `<p class="nota"><strong>${escaparHtml(t('dossier.nota'))}</strong> ${escaparHtml(notaLimpia)}</p>` : '';
    return `
      <article class="pieza">
        ${img ? `<img src="${img}" alt="${escaparHtml(m?.nombre)}" />` : `<div class="sin-foto">${escaparHtml(t('dossier.sinFoto'))}</div>`}
        <div class="info">
          ${cat}
          <h2>${escaparHtml(m?.nombre || t('dossier.pieza'))}</h2>
          ${ref}
          ${precioHtml}
          <p class="meta"><strong>${escaparHtml(t('dossier.medidas'))}</strong> ${escaparHtml(medidas)}</p>
          ${mat}
          ${notaHtml}
        </div>
      </article>
    `;
  }).join('');

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${proyectoLimpio ? `${escaparHtml(proyectoLimpio)} · ` : ''}${escaparHtml(t('dossier.titulo'))} · ${escaparHtml(marca.nombre)}</title>
  <style>
    body { font-family: Georgia, serif; color: #2b231d; margin: 32px; background: #fff; }
    header { border-bottom: 2px solid #2b231d; padding-bottom: 16px; margin-bottom: 28px; display: flex; justify-content: space-between; align-items: baseline; }
    h1 { margin: 0; font-size: 24px; }
    .proyecto { margin: 6px 0 0; font-size: 14px; font-weight: bold; color: #2b231d; font-family: sans-serif; }
    .sub { color: #6e5f54; font-size: 13px; font-family: sans-serif; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; }
    .pieza { border: 1px solid #e2dcd0; border-radius: 6px; padding: 14px; display: flex; gap: 14px; break-inside: avoid; }
    .pieza img, .sin-foto { width: 110px; height: 110px; object-fit: cover; border-radius: 4px; background: #f5f2ec; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 12px; color: #857468; }
    .info h2 { margin: 4px 0; font-size: 16px; }
    .cat { margin: 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #857468; font-family: sans-serif; }
    .ref { margin: 2px 0; font-size: 12px; font-family: monospace; color: #6e5f54; }
    .precio { margin: 6px 0; font-weight: bold; font-size: 14px; font-family: sans-serif; }
    .meta { margin: 2px 0; font-size: 12px; color: #54473e; font-family: sans-serif; }
    .nota { margin: 6px 0 0; padding: 5px 8px; border-radius: 4px; background: #f5f2ec; font-size: 12px; color: #3e322a; font-family: sans-serif; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escaparHtml(marca.nombre)}</h1>
      ${proyectoLimpio ? `<p class="proyecto">${escaparHtml(t('dossier.proyecto'))} ${escaparHtml(proyectoLimpio)}</p>` : ''}
      <p class="sub">${escaparHtml(marca.eslogan || '')} · ${escaparHtml(marca.contacto?.direccion || '')}</p>
    </div>
    <p class="sub">${escaparHtml(t('dossier.generada', { fecha }))}</p>
  </header>
  <main class="grid">${tarjetas}</main>
</body>
</html>`;
};

export const abrirDossierImprimible = (muebles = [], brand = BRAND, opciones = {}) => {
  const marca = brand || BRAND;
  const html = generarHtmlDossier(muebles, marca, opciones);
  const ventana = typeof window !== 'undefined' ? window.open('', '_blank') : null;
  if (ventana && ventana.document) {
    ventana.document.open();
    ventana.document.write(html);
    ventana.document.close();
    ventana.focus?.();
    ventana.print?.();
    return 'impreso';
  }
  descargarArchivo(new Blob([html], { type: 'text/html;charset=utf-8' }), `seleccion-${marca.idInterno || BRAND.idInterno}.html`);
  return 'descargado';
};
