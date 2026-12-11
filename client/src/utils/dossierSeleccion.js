import { BRAND } from '../theme/brand.config';
import { textoPrecio } from './format';
import { extraerMedidas } from './medidas';
import { descargarArchivo } from './descargarArchivo';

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
  const { ocultarPrecios = false, nombreProyecto = '', notas = {} } = opciones || {};
  const proyectoLimpio = typeof nombreProyecto === 'string' ? nombreProyecto.trim() : '';
  const mapaNotas = notas && typeof notas === 'object' ? notas : {};
  const fecha = new Date().toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const tarjetas = (Array.isArray(muebles) ? muebles : []).map((m) => {
    const img = urlSegura(m?.imagenes?.[0]);
    const medidas = m?.medidas?.trim() || extraerMedidas(m?.descripcion);
    const ref = m?.referencia ? `<p class="ref">Ref. ${escaparHtml(m.referencia)}</p>` : '';
    const cat = m?.categoria ? `<p class="cat">${escaparHtml(m.categoria)}</p>` : '';
    const precioHtml = ocultarPrecios ? '' : `<p class="precio">${escaparHtml(textoPrecio(m || {}))}</p>`;
    const mat = m?.material?.trim() ? `<p class="meta"><strong>Material:</strong> ${escaparHtml(m.material)}</p>` : '';
    const notaRaw = m?.id != null ? mapaNotas[m.id] : '';
    const notaLimpia = typeof notaRaw === 'string' ? notaRaw.trim() : '';
    const notaHtml = notaLimpia ? `<p class="nota"><strong>Nota:</strong> ${escaparHtml(notaLimpia)}</p>` : '';
    return `
      <article class="pieza">
        ${img ? `<img src="${img}" alt="${escaparHtml(m?.nombre)}" />` : '<div class="sin-foto">Sin foto</div>'}
        <div class="info">
          ${cat}
          <h2>${escaparHtml(m?.nombre || 'Pieza')}</h2>
          ${ref}
          ${precioHtml}
          <p class="meta"><strong>Medidas:</strong> ${escaparHtml(medidas)}</p>
          ${mat}
          ${notaHtml}
        </div>
      </article>
    `;
  }).join('');

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${proyectoLimpio ? `${escaparHtml(proyectoLimpio)} · ` : ''}Selección de piezas · ${escaparHtml(marca.nombre)}</title>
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
      ${proyectoLimpio ? `<p class="proyecto">Proyecto: ${escaparHtml(proyectoLimpio)}</p>` : ''}
      <p class="sub">${escaparHtml(marca.eslogan || '')} · ${escaparHtml(marca.contacto?.direccion || '')}</p>
    </div>
    <p class="sub">Selección generada el ${escaparHtml(fecha)}</p>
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
