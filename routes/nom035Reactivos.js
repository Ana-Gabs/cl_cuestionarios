// back-clima-laboral/cuestionarios/routes/nom035Reactivos.js
const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');

/**
 * Lista de reactivos NOM-035
 * Ruta RELATIVA: se monta como app.use('/nom035-reactivos', router)
 * => Gateway: 3001 /api/nom035-reactivos → Micro: 3005 /nom035-reactivos
 */
router.get('/', async (_req, res) => {
  try {
    const db = getDb();
    const items = await db
      .collection('nom035_reactivos')   // mismo nombre que usa Seccion.js
      .find({})
      .project({ texto: 1, dominio: 1, categoria: 1, seccionId: 1, item: 1 })
      .toArray();

    res.json(items);
  } catch (err) {
    console.error('[nom035-reactivos GET] ', err);
    res.status(500).json({ error: 'Error al listar NOM-035' });
  }
});

/** (opcional) Obtener por ID */
router.get('/:id', async (req, res) => {
  try {
    const db = getDb();
    const { id } = req.params;
    if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

    const doc = await db
      .collection('nom035_reactivos')
      .findOne({ _id: new ObjectId(id) });

    if (!doc) return res.status(404).json({ error: 'No encontrado' });
    res.json(doc);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener reactivo' });
  }
});

module.exports = router;
