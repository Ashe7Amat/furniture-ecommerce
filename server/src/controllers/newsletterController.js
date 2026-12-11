const emailUtil = require('../utils/email');
const supabase = require('../data/supabase');
const { BRAND } = require('../config/brand.config');
const { BOM, SEPARADOR, celdaCsv } = require('../utils/csv');
const { fechaDeHoy } = require('./catalogoCsvController');
const { SecretoNoConfigurado, verificarTokenBajaNewsletter } = require('../utils/newsletterToken');

const COLUMNAS_SUSCRIPTOR = ['id', 'email', 'created_at'];

const quiereHtml = (req) =>
  req.method === 'GET' && String(req.headers?.accept || '').includes('text/html');

const escaparHtml = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const paginaHtmlBaja = ({ titulo, mensaje }) => `<!DOCTYPE html>
<html lang="es">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escaparHtml(titulo)} · ${escaparHtml(BRAND.nombre)}</title>
  </head>
  <body>
    <main>
      <h1>${escaparHtml(titulo)}</h1>
      <p>${escaparHtml(mensaje)}</p>
      <p><a href="https://${escaparHtml(BRAND.dominio)}">Volver a ${escaparHtml(BRAND.nombre)}</a></p>
    </main>
  </body>
</html>`;

// Suscribe un correo electrónico a la newsletter.
// - Duplicado (23505): respuesta idempotente 200 sin volver a enviar correo.
// - Tabla aún no migrada (42P01): avisa en log sin datos personales y responde 200 tras enviar bienvenida.
const suscribirNewsletter = async (req, res) => {
  const { email } = req.body;

  try {
    const { error } = await supabase.from('newsletter_suscriptores').insert([{ email }]);
    if (error) {
      if (error.code === '23505') {
        return res.status(200).json({
          success: true,
          yaSuscrito: true,
          message: '¡Ya estabas en nuestra lista! Te avisaremos con las novedades.'
        });
      }
      if (error.code === '42P01') {
        console.warn(
          'Tabla newsletter_suscriptores no disponible todavía (pendiente de migración).'
        );
      } else {
        throw error;
      }
    }
  } catch (error) {
    console.error('Error al registrar suscripción a newsletter:', error.message);
    return res.status(500).json({
      error: 'No se pudo completar la suscripción. Inténtalo de nuevo en unos minutos.'
    });
  }

  await emailUtil.enviarBienvenidaNewsletter({ email });

  return res.status(201).json({
    success: true,
    message: '¡Gracias por suscribirte! Revisa tu correo.'
  });
};

// GET y POST /api/newsletter/baja: baja RGPD con token HMAC-SHA256 firmado.
const darDeBajaNewsletter = async (req, res) => {
  const token = req.query?.token || req.body?.token;

  let verificado;
  try {
    verificado = verificarTokenBajaNewsletter(token);
  } catch (error) {
    if (error instanceof SecretoNoConfigurado) {
      return res.status(503).json({
        error: 'El servicio de baja de newsletter no está disponible en este momento.'
      });
    }
    throw error;
  }

  if (!verificado) {
    const mensajeError = 'El enlace de baja no es válido o ha caducado.';
    if (quiereHtml(req)) {
      return res
        .status(400)
        .type('text/html; charset=utf-8')
        .send(paginaHtmlBaja({ titulo: 'Enlace no válido', mensaje: mensajeError }));
    }
    return res.status(400).json({ error: mensajeError });
  }

  try {
    const { error } = await supabase
      .from('newsletter_suscriptores')
      .delete()
      .eq('email', verificado.email);

    if (error) {
      if (error.code === '42P01') {
        console.warn(
          'Tabla newsletter_suscriptores no disponible todavía (pendiente de migración).'
        );
      } else {
        throw error;
      }
    }
  } catch (error) {
    console.error('Error al dar de baja en newsletter:', error.message);
    return res.status(500).json({
      error: 'No se pudo tramitar la baja en este momento.'
    });
  }

  const mensajeOk = 'Te has dado de baja de la newsletter correctamente.';
  if (quiereHtml(req)) {
    return res
      .status(200)
      .type('text/html; charset=utf-8')
      .send(paginaHtmlBaja({ titulo: 'Suscripción cancelada', mensaje: mensajeOk }));
  }

  return res.status(200).json({
    success: true,
    message: mensajeOk
  });
};

// GET /api/admin/newsletter (verificarAdmin)
const listarSuscriptoresNewsletter = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('newsletter_suscriptores')
      .select(COLUMNAS_SUSCRIPTOR.join(', '))
      .order('created_at', { ascending: false });

    let lista = data || [];
    if (error) {
      if (error.code === '42P01') {
        console.warn(
          'Tabla newsletter_suscriptores no disponible todavía (pendiente de migración).'
        );
        lista = [];
      } else {
        throw error;
      }
    }

    res.set('Cache-Control', 'private, no-store');
    return res.status(200).json({
      total: lista.length,
      suscriptores: lista
    });
  } catch (error) {
    console.error('Error al listar suscriptores de newsletter:', error.message);
    return res.status(500).json({ error: 'Error al obtener los suscriptores.' });
  }
};

// GET /api/admin/newsletter/csv (verificarAdmin)
const exportarSuscriptoresNewsletterCsv = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('newsletter_suscriptores')
      .select(COLUMNAS_SUSCRIPTOR.join(', '))
      .order('created_at', { ascending: false });

    let lista = data || [];
    if (error) {
      if (error.code === '42P01') {
        console.warn(
          'Tabla newsletter_suscriptores no disponible todavía (pendiente de migración).'
        );
        lista = [];
      } else {
        throw error;
      }
    }

    const lineas = [
      COLUMNAS_SUSCRIPTOR.map(celdaCsv).join(SEPARADOR),
      ...lista.map((fila) => COLUMNAS_SUSCRIPTOR.map((col) => celdaCsv(fila[col])).join(SEPARADOR))
    ];
    const csv = `${BOM}${lineas.join('\r\n')}\r\n`;

    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set(
      'Content-Disposition',
      `attachment; filename="newsletter-${BRAND.idInterno}-${fechaDeHoy()}.csv"`
    );
    res.set('Cache-Control', 'private, no-store');
    return res.status(200).send(csv);
  } catch (error) {
    console.error('Error al exportar suscriptores de newsletter:', error.message);
    return res.status(500).json({ error: 'Error al exportar los suscriptores.' });
  }
};

module.exports = {
  suscribirNewsletter,
  darDeBajaNewsletter,
  listarSuscriptoresNewsletter,
  exportarSuscriptoresNewsletterCsv
};
