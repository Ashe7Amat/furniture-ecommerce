const { z } = require('zod');
const { requerido, email } = require('./comunes');

// POST /api/alertas-disponibilidad -- el honeypot ("web") se comprueba antes (alertasRoutes.js).
const schemaAlertaDisponibilidad = z.object({
  mueble_id: requerido('Falta el identificador de la pieza.').uuid(
    'El identificador de la pieza no es válido.'
  ),
  email: email('Introduce un correo electrónico válido.')
    .max(160, 'El email es demasiado largo (máximo 160 caracteres).')
    .transform((v) => v.toLowerCase())
});

module.exports = { schemaAlertaDisponibilidad };
