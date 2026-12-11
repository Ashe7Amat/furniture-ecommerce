const express = require('express');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const { crearAlertaDisponibilidad } = require('../controllers/alertasController');
const { validar } = require('../middleware/validar');
const { schemaAlertaDisponibilidad } = require('../schemas/alertas');

const limitadorAlertas = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Has realizado demasiados intentos. Espera unos minutos antes de volver a intentarlo.'
  }
});

// Honeypot anti-spam: si el campo oculto "web" llega relleno, responde 200 sin tocar BD.
const comprobarHoneypot = (req, res, next) => {
  if (req.body?.web) {
    return res.status(200).json({ success: true });
  }
  next();
};

router.post(
  '/',
  limitadorAlertas,
  comprobarHoneypot,
  validar(schemaAlertaDisponibilidad),
  crearAlertaDisponibilidad
);

module.exports = router;
