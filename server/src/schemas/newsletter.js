const { z } = require('zod');
const { email } = require('./comunes');

// POST /api/newsletter -- el honeypot ("web") se comprueba antes de llegar aquí (newsletterRoutes.js).
const schemaNewsletter = z.object({
  email: email('Introduce un correo electrónico válido.')
    .max(160, 'El email es demasiado largo (máximo 160 caracteres).')
    .transform((v) => v.toLowerCase())
});

module.exports = { schemaNewsletter };
