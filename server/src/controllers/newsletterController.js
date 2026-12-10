const emailUtil = require('../utils/email');
const supabase = require('../data/supabase');

// Suscribe un correo electrónico a la newsletter de Nave 5.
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

module.exports = { suscribirNewsletter };
