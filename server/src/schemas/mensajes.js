const { z } = require('zod');
const { requerido } = require('./comunes');

// POST /api/admin/mensajes/:id/respuestas -- la respuesta que escribe el administrador en el panel.
// Mismo tope que el mensaje del formulario de contacto (5000 caracteres).
const schemaRespuestaMensaje = z.object({
  texto: requerido('Escribe la respuesta.').max(
    5000,
    'La respuesta es demasiado larga (máximo 5000 caracteres).'
  )
});

module.exports = { schemaRespuestaMensaje };
