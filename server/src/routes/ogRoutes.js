const express = require('express');
const router = express.Router();
const { obtenerOgMueble } = require('../controllers/ogController');

// GET /og/mueble/:id -- Metadatos Open Graph dinámicos para bots de redes sociales y mensajería
router.get('/mueble/:id', obtenerOgMueble);

module.exports = router;
