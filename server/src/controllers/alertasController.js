const supabase = require('../data/supabase');
const emailUtil = require('../utils/email');

// Registra una alerta puntual para avisar por correo cuando una pieza alquilada vuelva a estar
// disponible.
// - Duplicado (23505): respuesta idempotente 200 (y reactiva el aviso si ya fue notificado antes).
// - Tabla aún no migrada (42P01): avisa en log sin datos personales y responde 201 sin romper.
const crearAlertaDisponibilidad = async (req, res) => {
  const { mueble_id, email } = req.body;

  try {
    const { data: mueble, error: errorMueble } = await supabase
      .from('muebles')
      .select('id, nombre, estado')
      .eq('id', mueble_id)
      .maybeSingle();

    if (errorMueble) throw errorMueble;
    if (!mueble) {
      return res.status(404).json({ error: 'Pieza no encontrada.' });
    }
    if (mueble.estado !== 'alquilado') {
      return res.status(400).json({
        error:
          mueble.estado === 'vendido'
            ? 'Esta pieza ya se ha vendido.'
            : 'Esta pieza ya está disponible ahora mismo.'
      });
    }

    const { error } = await supabase.from('alertas_disponibilidad').insert([{ mueble_id, email }]);

    if (error) {
      if (error.code === '23505') {
        await supabase
          .from('alertas_disponibilidad')
          .update({ notificado_en: null })
          .eq('mueble_id', mueble_id)
          .eq('email', email)
          .not('notificado_en', 'is', null);

        return res.status(200).json({
          success: true,
          yaRegistrado: true,
          message: 'Ya estabas apuntado/a. Te avisaremos en cuanto vuelva a estar disponible.'
        });
      }
      if (error.code === '42P01') {
        console.warn(
          'Tabla alertas_disponibilidad no disponible todavía (pendiente de migración).'
        );
      } else {
        throw error;
      }
    }

    return res.status(201).json({
      success: true,
      message: '¡Apuntado! Te enviaremos un correo en cuanto vuelva a estar disponible.'
    });
  } catch (error) {
    console.error('Error al registrar alerta de disponibilidad:', error.message);
    return res.status(500).json({
      error: 'No se pudo registrar el aviso. Inténtalo de nuevo en unos minutos.'
    });
  }
};

// Best-effort: notifica a quienes solicitaron aviso cuando una pieza alquilada vuelve a
// `estado: 'disponible'`. Nunca lanza para no bloquear el PUT del catálogo.
const notificarAlertasDisponibilidad = async (mueble) => {
  if (!mueble?.id) return { notificadas: 0 };
  try {
    const { data: pendientes, error } = await supabase
      .from('alertas_disponibilidad')
      .select('id, email')
      .eq('mueble_id', mueble.id)
      .is('notificado_en', null);

    if (error) {
      if (error.code === '42P01') {
        console.warn(
          'Tabla alertas_disponibilidad no disponible todavía (pendiente de migración).'
        );
      } else {
        console.error('Error al consultar alertas de disponibilidad:', error.message);
      }
      return { notificadas: 0 };
    }

    if (!pendientes || pendientes.length === 0) {
      return { notificadas: 0 };
    }

    const idsNotificados = [];
    for (const alerta of pendientes) {
      try {
        await emailUtil.enviarAvisoDisponibilidad({ email: alerta.email, mueble });
        idsNotificados.push(alerta.id);
      } catch (errEmail) {
        console.error('Error al enviar aviso de disponibilidad:', errEmail.message || errEmail);
      }
    }

    if (idsNotificados.length > 0) {
      const { error: errorUpdate } = await supabase
        .from('alertas_disponibilidad')
        .update({ notificado_en: new Date().toISOString() })
        .in('id', idsNotificados);
      if (errorUpdate && errorUpdate.code !== '42P01') {
        console.error('Error al marcar alertas como notificadas:', errorUpdate.message);
      }
    }

    return { notificadas: idsNotificados.length };
  } catch (error) {
    console.error('Error inesperado al notificar alertas de disponibilidad:', error.message);
    return { notificadas: 0 };
  }
};

module.exports = { crearAlertaDisponibilidad, notificarAlertasDisponibilidad };
