const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { suscribirNewsletter, darDeBajaNewsletter } = require('../controllers/newsletterController');
const { validar } = require('../middleware/validar');
const { schemaNewsletter } = require('../schemas/newsletter');

const limitadorNewsletter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Has realizado demasiados intentos. Espera unos minutos antes de volver a intentarlo.'
  }
});

// Honeypot anti-spam: si el campo oculto "web" llega relleno, responde 200 sin tocar BD ni correo.
const comprobarHoneypot = (req, res, next) => {
  if (req.body?.web) {
    return res.status(200).json({ success: true });
  }
  next();
};

router.post(
  '/',
  limitadorNewsletter,
  comprobarHoneypot,
  validar(schemaNewsletter),
  suscribirNewsletter
);

router.get('/baja', limitadorNewsletter, darDeBajaNewsletter);
router.post('/baja', limitadorNewsletter, darDeBajaNewsletter);

module.exports = router;
