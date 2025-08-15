// back-clima-laboral/cuestionarios/routes/reactivos.js
const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');

/**
 * Crear reactivo CLIMA
 * Permite preguntas cerradas (Likert) y abiertas:
 *  - Cerrada  => requiere escalaId (Likert)
 *  - Abierta  => esAbierta:true y NO lleva escalaId
 */
router.post('/', async (req, res) => {
  const db = getDb();
  const { texto, dimensionId, escalaId, esAbierta } = req.body;

  if (!texto || !dimensionId) {
    return res.status(400).json({ error: 'texto y dimensionId son obligatorios' });
  }
  if (!ObjectId.isValid(dimensionId)) {
    return res.status(400).json({ error: 'dimensionId inválido' });
  }

  // Cerrada => escalaId requerido; Abierta => NO escalaId
  if (!esAbierta && (!escalaId || !ObjectId.isValid(escalaId))) {
    return res.status(400).json({ error: 'escalaId es obligatorio y válido para preguntas cerradas' });
  }

  try {
    const doc = {
      texto,
      dimensionId: new ObjectId(dimensionId),
      esAbierta: !!esAbierta,
      activo: true
    };
    if (!esAbierta) doc.escalaId = new ObjectId(escalaId);

    const result = await db.collection('reactivos').insertOne(doc);
    res.status(201).json({ mensaje: 'Reactivo creado', id: result.insertedId });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear reactivo', detalle: err.message });
  }
});

/**
 * Listar reactivos CLIMA con join a dimensión y escala (si existe)
 */
router.get('/', async (_req, res) => {
  const db = getDb();
  try {
    const items = await db.collection('reactivos').aggregate([
      { $match: { activo: { $ne: false } } },
      {
        $lookup: {
          from: 'dimensiones',
          localField: 'dimensionId',
          foreignField: '_id',
          as: 'dimension'
        }
      },
      { $unwind: '$dimension' },
      {
        $lookup: {
          from: 'escalas',
          localField: 'escalaId',
          foreignField: '_id',
          as: 'escala'
        }
      },
      { $unwind: { path: '$escala', preserveNullAndEmptyArrays: true } }
    ]).toArray();

    res.json(items);
  } catch (err) {
    res.status(500).json({ error: 'Error al listar reactivos', detalle: err.message });
  }
});

/**
 * Obtener reactivo por ID
 */
router.post('/get', async (req, res) => {
  const db = getDb();
  const { id } = req.body;

  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const out = await db.collection('reactivos').aggregate([
      { $match: { _id: new ObjectId(id) } },
      {
        $lookup: {
          from: 'dimensiones',
          localField: 'dimensionId',
          foreignField: '_id',
          as: 'dimension'
        }
      },
      { $unwind: '$dimension' },
      {
        $lookup: {
          from: 'escalas',
          localField: 'escalaId',
          foreignField: '_id',
          as: 'escala'
        }
      },
      { $unwind: { path: '$escala', preserveNullAndEmptyArrays: true } }
    ]).toArray();

    if (!out.length) return res.status(404).json({ error: 'Reactivo no encontrado' });
    res.json(out[0]);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener reactivo', detalle: err.message });
  }
});

/**
 * Actualizar reactivo
 */
router.put('/update', async (req, res) => {
  const db = getDb();
  const { id, texto, dimensionId, escalaId, esAbierta } = req.body;

  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  const $set = {};
  if (texto) $set.texto = texto;
  if (typeof esAbierta === 'boolean') $set.esAbierta = esAbierta;

  if (dimensionId) {
    if (!ObjectId.isValid(dimensionId)) return res.status(400).json({ error: 'dimensionId inválido' });
    $set.dimensionId = new ObjectId(dimensionId);
  }

  if (esAbierta === true) {
    $set.escalaId = undefined; // quitar escala
  } else if (escalaId) {
    if (!ObjectId.isValid(escalaId)) return res.status(400).json({ error: 'escalaId inválido' });
    $set.escalaId = new ObjectId(escalaId);
  }

  try {
    const r = await db.collection('reactivos').updateOne({ _id: new ObjectId(id) }, { $set });
    if (!r.matchedCount) return res.status(404).json({ error: 'Reactivo no encontrado' });

    const actualizado = await db.collection('reactivos').findOne({ _id: new ObjectId(id) });
    res.json({ mensaje: 'Reactivo actualizado', data: actualizado });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar reactivo', detalle: err.message });
  }
});

/**
 * Eliminar reactivo
 */
router.delete('/delete', async (req, res) => {
  const db = getDb();
  const { id } = req.body;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const r = await db.collection('reactivos').deleteOne({ _id: new ObjectId(id) });
    if (!r.deletedCount) return res.status(404).json({ error: 'Reactivo no encontrado' });
    res.json({ mensaje: 'Reactivo eliminado' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar reactivo', detalle: err.message });
  }
});

module.exports = router;
