// respuestas/routes/preguntasAbiertas.js
const express = require('express');
const router  = express.Router();
const { getDb } = require('../config/db');

// GET /api/cuestionarios/preguntas-abiertas
router.get('/preguntas-abiertas', async (req, res) => {
  const db = getDb();
  try {
    // 1) Leer sólo seccion y texto
    const raw = await db
      .collection('preguntas_abiertas')
      .find()
      .project({ seccion:1, texto:1 })
      .toArray();

    // 2) Mapear y añadir idPregunta = "P1", "P2", ...
    const preguntas = raw.map((p, idx) => ({
      idPregunta: `P${idx + 1}`, 
      seccion:     p.seccion,
      texto:       p.texto
    }));

    return res.json(preguntas);
  } catch (err) {
    console.error('Error al listar preguntas abiertas:', err);
    return res.status(500).json({ error: 'Error interno al listar preguntas abiertas' });
  }
});

module.exports = router;
