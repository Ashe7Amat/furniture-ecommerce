const supabase = require('../data/supabase');
const { BRAND } = require('../config/brand.config');
const { preciosVisibles } = require('../utils/precios');
const { rutaMueble, extraerIdDeSlug, extraerUuid } = require('../utils/slugMueble');

const COLUMNAS_OG =
  'id, nombre, categoria, descripcion, precio_venta, precio_alquiler_dia, imagenes, estado, referencia, medidas';
const COLUMNAS_OG_SIN_MEDIDAS =
  'id, nombre, categoria, descripcion, precio_venta, precio_alquiler_dia, imagenes, estado, referencia';

const MAX_DESCRIPCION_META = 150;
const MIN_DESCRIPCION_SOLA = 80;

const escaparHtml = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const cortarTexto = (texto) => {
  if (texto.length <= MAX_DESCRIPCION_META) return texto;
  const corte = texto.slice(0, MAX_DESCRIPCION_META - 1);
  const ultimoEspacio = corte.lastIndexOf(' ');
  const resumen = ultimoEspacio > 0 ? corte.slice(0, ultimoEspacio) : corte;
  return `${resumen.replace(/[\s.,;:—-]+$/, '')}…`;
};

const conPunto = (texto) => (/[.!?…]$/.test(texto) ? texto : `${texto}.`);

const descripcionParaOg = ({ nombre, descripcion } = {}) => {
  const limpio = String(descripcion || '')
    .replace(/\s+/g, ' ')
    .trim();
  const texto = /\p{L}/u.test(limpio) ? limpio : '';
  if (!texto) {
    return nombre
      ? cortarTexto(`${nombre} — disponible en ${BRAND.nombre} (${BRAND.contacto.ciudad}).`)
      : `${BRAND.nombre} · ${BRAND.eslogan} (${BRAND.contacto.ciudad}).`;
  }
  if (texto.length < MIN_DESCRIPCION_SOLA && nombre) {
    return cortarTexto(`${conPunto(nombre)} ${conPunto(texto)} Disponible en ${BRAND.nombre}.`);
  }
  return cortarTexto(texto);
};

const imagenParaOg = (imagenes) => {
  const primera = Array.isArray(imagenes) ? imagenes[0] : null;
  if (typeof primera === 'string' && /^https?:\/\//i.test(primera.trim())) {
    return primera.trim();
  }
  return `${BRAND.web}/og-image.png`;
};

const consultarMueblePorId = async (id) => {
  let resultado = await supabase.from('muebles').select(COLUMNAS_OG).eq('id', id).maybeSingle();
  if (resultado.error?.code === '42703') {
    resultado = await supabase
      .from('muebles')
      .select(COLUMNAS_OG_SIN_MEDIDAS)
      .eq('id', id)
      .maybeSingle();
  }
  return resultado;
};

const generarHtmlFallback = ({ noindex = false } = {}) => {
  const titulo = `${BRAND.nombre} | ${BRAND.eslogan}`;
  const descripcion = `${BRAND.nombre} · ${BRAND.eslogan} (${BRAND.contacto.ciudad}).`;
  const imagen = `${BRAND.web}/og-image.png`;
  const url = BRAND.web;

  const metaRobots = noindex ? '\n  <meta name="robots" content="noindex" />' : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escaparHtml(titulo)}</title>${metaRobots}
  <meta name="description" content="${escaparHtml(descripcion)}" />
  <link rel="canonical" href="${escaparHtml(url)}" />
  <meta property="og:site_name" content="${escaparHtml(BRAND.nombre)}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${escaparHtml(titulo)}" />
  <meta property="og:description" content="${escaparHtml(descripcion)}" />
  <meta property="og:image" content="${escaparHtml(imagen)}" />
  <meta property="og:url" content="${escaparHtml(url)}" />
  <meta property="og:locale" content="es_ES" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escaparHtml(titulo)}" />
  <meta name="twitter:description" content="${escaparHtml(descripcion)}" />
  <meta name="twitter:image" content="${escaparHtml(imagen)}" />
</head>
<body></body>
</html>
`;
};

const generarHtmlMueble = (mueble) => {
  const titulo = `${mueble.nombre} | ${BRAND.nombre}`;
  const descripcion = descripcionParaOg(mueble);
  const imagen = imagenParaOg(mueble.imagenes);
  const canonicalUrl = `${BRAND.web}${rutaMueble(mueble)}`;

  const precioValido =
    preciosVisibles() &&
    mueble.precio_venta != null &&
    mueble.precio_venta !== '' &&
    Number.isFinite(Number(mueble.precio_venta)) &&
    Number(mueble.precio_venta) > 0;

  const metaPrecio = precioValido
    ? `\n  <meta property="product:price:amount" content="${escaparHtml(Number(mueble.precio_venta).toFixed(2))}" />\n  <meta property="product:price:currency" content="EUR" />`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escaparHtml(titulo)}</title>
  <meta name="description" content="${escaparHtml(descripcion)}" />
  <link rel="canonical" href="${escaparHtml(canonicalUrl)}" />
  <meta property="og:site_name" content="${escaparHtml(BRAND.nombre)}" />
  <meta property="og:type" content="product" />
  <meta property="og:title" content="${escaparHtml(titulo)}" />
  <meta property="og:description" content="${escaparHtml(descripcion)}" />
  <meta property="og:image" content="${escaparHtml(imagen)}" />
  <meta property="og:url" content="${escaparHtml(canonicalUrl)}" />
  <meta property="og:locale" content="es_ES" />${metaPrecio}
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escaparHtml(titulo)}" />
  <meta name="twitter:description" content="${escaparHtml(descripcion)}" />
  <meta name="twitter:image" content="${escaparHtml(imagen)}" />
</head>
<body></body>
</html>
`;
};

// GET /og/mueble/:id -- HTML ligero con etiquetas Open Graph y Twitter Card para bots sociales.
const obtenerOgMueble = async (req, res) => {
  const rawParam = typeof req.params.id === 'string' ? req.params.id.trim() : '';
  const id = extraerIdDeSlug(rawParam);

  if (!id) {
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Cache-Control', 'no-store');
    return res.status(404).send(generarHtmlFallback({ noindex: true }));
  }

  try {
    let { data, error } = await consultarMueblePorId(id);

    if (!error && !data && rawParam !== id && !extraerUuid(rawParam)) {
      ({ data, error } = await consultarMueblePorId(rawParam));
    }

    if (error) throw error;

    if (!data) {
      res.set('Content-Type', 'text/html; charset=utf-8');
      res.set('Cache-Control', 'no-store');
      return res.status(404).send(generarHtmlFallback({ noindex: true }));
    }

    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600');
    return res.status(200).send(generarHtmlMueble(data));
  } catch (error) {
    console.error('Error al generar OG del mueble:', error.message);
    res.set('Content-Type', 'text/html; charset=utf-8');
    res.set('Cache-Control', 'public, max-age=60');
    return res.status(200).send(generarHtmlFallback());
  }
};

module.exports = {
  obtenerOgMueble,
  escaparHtml,
  descripcionParaOg,
  imagenParaOg,
  generarHtmlMueble,
  generarHtmlFallback
};
