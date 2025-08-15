const express = require('express');
const router = express.Router();
const { getDb } = require('../config/db');

// GET /api/cuestionarios/nom035/secciones
router.get('/secciones', async (req, res) => {
  const db = getDb();
  try {
    const secciones = await db
      .collection('nom035_secciones')
      .find()
      .project({ _id: 1, nombre: 1, descripcion: 1 })
      .toArray();
    res.json(secciones);
  } catch (err) {
    console.error('Error al listar secciones NOM035:', err);
    res.status(500).json({ error: 'Error interno al listar secciones NOM035' });
  }
});

module.exports = router;
