const supabase = require('../data/supabase');
// Módulo entero, no desestructurado, para que los tests puedan sustituir enviarRespuestaContacto.
const email = require('../utils/email');

// Panel "Mensajes": los mensajes del formulario de contacto guardados en mensajes_contacto (ver
// contactoController.js). Solo para administradores (verificarAdmin en adminRoutes.js).
// La tabla se crea con server/migrations/20261005002322_create_mensajes_contacto.sql (aplicada el
// 5 oct 2026).

const COLUMNAS_MENSAJE = 'id, nombre, email, mensaje, leido, created_at';
// Los más recientes primero, y un tope para que la lista no crezca sin fin en una sola respuesta.
const MAX_MENSAJES = 500;
// Respuestas enviadas desde el panel (tabla mensajes_respuestas, migración
// 20261215020000_create_mensajes_respuestas.sql). Las escribe solo el administrador, así que son pocas:
// se leen todas de una vez (con un tope) y se reparten entre los mensajes de la lista.
const COLUMNAS_RESPUESTA = 'id, mensaje_id, texto, enviado_por, created_at';
const MAX_RESPUESTAS = 2000;
// Postgres: «relation ... does not exist». Mientras la tabla no exista, el panel funciona como antes.
const SIN_TABLA = '42P01';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Las respuestas de todos los mensajes, agrupadas por mensaje y de la más antigua a la más nueva. Si
// no se pueden leer (por ejemplo, antes de crear la tabla), la lista de mensajes sale igual, sin ellas.
const leerRespuestas = async () => {
  const porMensaje = new Map();
  try {
    const { data, error } = await supabase
      .from('mensajes_respuestas')
      .select(COLUMNAS_RESPUESTA)
      .order('created_at', { ascending: true })
      .limit(MAX_RESPUESTAS);
    if (error) throw error;
    for (const r of data) {
      if (!porMensaje.has(r.mensaje_id)) porMensaje.set(r.mensaje_id, []);
      porMensaje.get(r.mensaje_id).push(r);
    }
  } catch (error) {
    console.error('No se pudieron leer las respuestas de los mensajes:', error.message);
  }
  return porMensaje;
};

// GET /api/admin/mensajes -- cada mensaje lleva `respuestas`, las enviadas desde el panel.
const obtenerMensajes = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('mensajes_contacto')
      .select(COLUMNAS_MENSAJE)
      .order('created_at', { ascending: false })
      .limit(MAX_MENSAJES);
    if (error) throw error;

    const respuestas = await leerRespuestas();
    const conRespuestas = data.map((m) => ({ ...m, respuestas: respuestas.get(m.id) || [] }));

    res.set('Cache-Control', 'private, no-store');
    res.status(200).json(conRespuestas);
  } catch (error) {
    console.error('Error al obtener los mensajes de contacto:', error.message);
    res.status(500).json({ error: 'Error al obtener los mensajes.' });
  }
};

// PATCH /api/admin/mensajes/:id/leido -- marca el mensaje como leído. Con { "leido": false } en el
// cuerpo, lo vuelve a dejar como no leído.
const marcarLeido = async (req, res) => {
  const { id } = req.params;
  if (!UUID.test(id)) return res.status(400).json({ error: 'Id de mensaje no válido.' });
  const leido = req.body?.leido === false ? false : true;

  try {
    const { data, error } = await supabase
      .from('mensajes_contacto')
      .update({ leido })
      .eq('id', id)
      .select(COLUMNAS_MENSAJE);
    if (error) throw error;
    if (!data || data.length === 0) {
      return res.status(404).json({ error: 'Mensaje no encontrado.' });
    }
    res.status(200).json(data[0]);
  } catch (error) {
    console.error('Error al marcar el mensaje como leído:', error.message);
    res.status(500).json({ error: 'Error al actualizar el mensaje.' });
  }
};

// POST /api/admin/mensajes/:id/respuestas -- { texto } (ya validado y recortado, schemas/mensajes.js).
// Primero se guarda la respuesta y después sale el email al cliente. Si el email falla, la respuesta
// guardada se borra y se responde 502: en el panel solo queda lo que de verdad le ha llegado al cliente.
// Al responder, el mensaje queda leído.
const responderMensaje = async (req, res) => {
  const { id } = req.params;
  if (!UUID.test(id)) return res.status(400).json({ error: 'Id de mensaje no válido.' });
  const { texto } = req.body;

  try {
    const { data: mensaje, error: errorMensaje } = await supabase
      .from('mensajes_contacto')
      .select(COLUMNAS_MENSAJE)
      .eq('id', id)
      .maybeSingle();
    if (errorMensaje) throw errorMensaje;
    if (!mensaje) return res.status(404).json({ error: 'Mensaje no encontrado.' });

    const { data: guardadas, error: errorGuardar } = await supabase
      .from('mensajes_respuestas')
      .insert([{ mensaje_id: id, texto, enviado_por: req.usuario.email }])
      .select(COLUMNAS_RESPUESTA);
    if (errorGuardar) {
      if (errorGuardar.code === SIN_TABLA) {
        return res.status(503).json({
          error: 'Responder desde el panel todavía no está activado. Contesta desde tu correo.'
        });
      }
      throw errorGuardar;
    }
    const respuesta = guardadas[0];

    const enviado = await email.enviarRespuestaContacto({
      nombre: mensaje.nombre,
      email: mensaje.email,
      texto,
      mensajeOriginal: mensaje.mensaje,
      fechaOriginal: mensaje.created_at
    });
    if (!enviado) {
      const { error: errorBorrar } = await supabase
        .from('mensajes_respuestas')
        .delete()
        .eq('id', respuesta.id);
      if (errorBorrar) {
        console.error('No se pudo borrar la respuesta que no se envió:', errorBorrar.message);
      }
      return res.status(502).json({
        error: 'No se pudo enviar el email. La respuesta no se ha guardado: inténtalo de nuevo.'
      });
    }

    if (!mensaje.leido) {
      const { error: errorLeido } = await supabase
        .from('mensajes_contacto')
        .update({ leido: true })
        .eq('id', id);
      if (errorLeido)
        console.error('No se pudo marcar como leído el mensaje respondido:', errorLeido.message);
    }

    res.status(201).json(respuesta);
  } catch (error) {
    console.error('Error al responder el mensaje de contacto:', error.message);
    res.status(500).json({ error: 'No se pudo enviar la respuesta.' });
  }
};

module.exports = { obtenerMensajes, marcarLeido, responderMensaje, MAX_MENSAJES };
