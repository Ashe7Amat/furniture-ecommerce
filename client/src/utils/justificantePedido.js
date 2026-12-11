import { BRAND } from '../theme/brand.config';
import { formatPrice } from './format';
import { descargarArchivo } from './descargarArchivo';
import { traducir, esIdiomaValido, IDIOMA_DEFECTO } from '../i18n/traducciones';

const LOCALES_FECHA = { es: 'es-ES', ca: 'ca-ES', en: 'en-GB', fr: 'fr-FR' };
const CLAVES_ESTADO = {
  procesando: 'justificante.estadoProcesando',
  enviado: 'justificante.estadoEnviado',
  entregado: 'justificante.estadoEntregado',
  cancelado: 'justificante.estadoCancelado'
};

const escaparHtml = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const formatearFecha = (fecha, lang) => {
  if (!fecha) return '—';
  const d = new Date(fecha);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(LOCALES_FECHA[lang], { day: 'numeric', month: 'long', year: 'numeric' });
};

export const generarHtmlJustificante = (pedido = {}, brand = BRAND, idioma = IDIOMA_DEFECTO) => {
  const marca = brand || BRAND;
  const lang = esIdiomaValido(idioma) ? idioma : IDIOMA_DEFECTO;
  const t = (clave, vars) => traducir(lang, clave, vars);
  const datos = pedido && typeof pedido === 'object' ? pedido : {};
  const idPedido = datos.id != null ? String(datos.id).trim() : '';
  const refCorta = idPedido ? idPedido.slice(0, 8).toUpperCase() : 'SIN-REF';
  const fechaTexto = formatearFecha(datos.created_at, lang);
  const estadoRaw = String(datos.estado || 'procesando').trim().toLowerCase();
  const estadoTexto = CLAVES_ESTADO[estadoRaw] ? t(CLAVES_ESTADO[estadoRaw]) : datos.estado || t('justificante.estadoProcesando');
  const direccionEnvio = datos.direccion_envio || datos.cliente_info?.direccion || '';
  const items = Array.isArray(datos.items) ? datos.items : [];

  let subtotalCalculado = 0;
  let hayPrecios = false;

  const filasHtml = items.length === 0
    ? `<tr><td colspan="4" class="vacio">${escaparHtml(t('justificante.sinArticulos'))}</td></tr>`
    : items.map((item) => {
        const nombre = escaparHtml(item?.nombre || t('dossier.pieza'));
        const modalidad = item?.modalidad === 'alquiler' ? ` ${t('justificante.alquilerDia')}` : '';
        const cantidadNum = Number(item?.cantidad);
        const cantidad = !Number.isNaN(cantidadNum) && cantidadNum > 0 ? cantidadNum : 1;
        const precioNum = Number(item?.precio);
        const precioValido = item?.precio != null && item?.precio !== '' && !Number.isNaN(precioNum);
        if (precioValido) {
          hayPrecios = true;
          subtotalCalculado += precioNum * cantidad;
        }
        const precioTexto = precioValido ? `${formatPrice(precioNum)} €` : '—';
        const importeTexto = precioValido ? `${formatPrice(precioNum * cantidad)} €` : '—';
        return `
          <tr>
            <td>${nombre}${modalidad}</td>
            <td class="num">${cantidad}</td>
            <td class="num">${escaparHtml(precioTexto)}</td>
            <td class="num">${escaparHtml(importeTexto)}</td>
          </tr>`;
      }).join('');

  const totalNum = datos.total != null && datos.total !== '' && !Number.isNaN(Number(datos.total))
    ? Number(datos.total)
    : subtotalCalculado;
  const subtotalNum = datos.subtotal != null && datos.subtotal !== '' && !Number.isNaN(Number(datos.subtotal))
    ? Number(datos.subtotal)
    : (hayPrecios ? subtotalCalculado : totalNum);

  const localidad = [marca.contacto?.codigoPostal, marca.contacto?.ciudad].filter(Boolean).join(' ');
  const lineaDireccionEmpresa = [marca.contacto?.direccion, localidad].filter(Boolean).join(' · ');

  return `<!doctype html>
<html lang="${lang}">
<head>
  <meta charset="utf-8" />
  <title>${escaparHtml(t('justificante.titulo'))} #${escaparHtml(refCorta)} · ${escaparHtml(marca.nombre)}</title>
  <style>
    body { font-family: Georgia, serif; color: #2b231d; margin: 32px; background: #fff; }
    header { border-bottom: 2px solid #2b231d; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    h1 { margin: 0 0 4px; font-size: 22px; }
    .sub { margin: 2px 0; color: #6e5f54; font-size: 13px; font-family: sans-serif; }
    .doc-meta { text-align: right; font-family: sans-serif; }
    .doc-titulo { margin: 0 0 4px; font-size: 15px; font-weight: bold; letter-spacing: 0.5px; text-transform: uppercase; }
    .datos { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 24px; padding: 14px; background: #faf8f4; border: 1px solid #e2dcd0; border-radius: 6px; font-family: sans-serif; font-size: 13px; }
    .datos p { margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-family: sans-serif; font-size: 13px; }
    th, td { padding: 10px 8px; border-bottom: 1px solid #e2dcd0; text-align: left; }
    th { font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; color: #6e5f54; border-bottom: 2px solid #2b231d; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .vacio { text-align: center; color: #6e5f54; font-style: italic; }
    .resumen { margin-left: auto; width: 260px; font-family: sans-serif; font-size: 14px; }
    .resumen-fila { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #e2dcd0; }
    .resumen-total { font-weight: bold; font-size: 16px; border-bottom: 2px solid #2b231d; border-top: 1px solid #2b231d; padding: 10px 0; margin-top: 4px; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>${escaparHtml(marca.nombre)}</h1>
      ${marca.contacto?.cif ? `<p class="sub">${escaparHtml(t('justificante.nif'))} ${escaparHtml(marca.contacto.cif)}</p>` : ''}
      ${lineaDireccionEmpresa ? `<p class="sub">${escaparHtml(lineaDireccionEmpresa)}</p>` : ''}
    </div>
    <div class="doc-meta">
      <p class="doc-titulo">${escaparHtml(t('justificante.titulo'))}</p>
      <p class="sub">${escaparHtml(t('justificante.pedido'))} <strong>#${escaparHtml(refCorta)}</strong></p>
      ${idPedido ? `<p class="sub">${escaparHtml(t('justificante.id'))} ${escaparHtml(idPedido)}</p>` : ''}
    </div>
  </header>

  <section class="datos">
    <div>
      <p><strong>${escaparHtml(t('justificante.fecha'))}</strong> ${escaparHtml(fechaTexto)}</p>
      <p><strong>${escaparHtml(t('justificante.estado'))}</strong> ${escaparHtml(estadoTexto)}</p>
    </div>
    <div>
      <p><strong>${escaparHtml(t('justificante.direccionEnvio'))}</strong> ${escaparHtml(direccionEnvio || t('justificante.noEspecificada'))}</p>
    </div>
  </section>

  <table>
    <thead>
      <tr>
        <th>${escaparHtml(t('justificante.articulo'))}</th>
        <th class="num">${escaparHtml(t('justificante.cantidad'))}</th>
        <th class="num">${escaparHtml(t('justificante.precio'))}</th>
        <th class="num">${escaparHtml(t('justificante.importe'))}</th>
      </tr>
    </thead>
    <tbody>${filasHtml}</tbody>
  </table>

  <section class="resumen">
    <div class="resumen-fila">
      <span>${escaparHtml(t('justificante.subtotal'))}</span>
      <span>${escaparHtml(`${formatPrice(subtotalNum)} €`)}</span>
    </div>
    <div class="resumen-fila resumen-total">
      <span>${escaparHtml(t('justificante.total'))}</span>
      <span>${escaparHtml(`${formatPrice(totalNum)} €`)}</span>
    </div>
  </section>
</body>
</html>`;
};

export const abrirJustificanteImprimible = (pedido = {}, brand = BRAND, idioma = IDIOMA_DEFECTO) => {
  const marca = brand || BRAND;
  const html = generarHtmlJustificante(pedido, marca, idioma);
  const idPedido = pedido?.id != null ? String(pedido.id).trim() : '';
  const refArchivo = (idPedido ? idPedido.slice(0, 8).toLowerCase() : 'pedido').replace(/[^a-z0-9_-]/g, '');
  const ventana = typeof window !== 'undefined' ? window.open('', '_blank') : null;
  if (ventana && ventana.document) {
    ventana.document.open();
    ventana.document.write(html);
    ventana.document.close();
    ventana.focus?.();
    ventana.print?.();
    return 'impreso';
  }
  descargarArchivo(
    new Blob([html], { type: 'text/html;charset=utf-8' }),
    `justificante-${refArchivo || 'pedido'}.html`
  );
  return 'descargado';
};
