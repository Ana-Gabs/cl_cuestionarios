const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');

// Crear escala
router.post('/', async (req, res) => {
  const db = getDb();
  const { nombre, valores, puntos } = req.body;

  if (!nombre || !Array.isArray(valores) || !Array.isArray(puntos)) {
    return res.status(400).json({ error: 'nombre, valores y puntos son obligatorios' });
  }

  if (valores.length !== puntos.length) {
    return res.status(400).json({ error: 'valores y puntos deben tener la misma longitud' });
  }

  try {
    const nueva = { nombre, valores, puntos };
    const result = await db.collection('escalas').insertOne(nueva);
    res.status(201).json({ mensaje: 'Escala creada', id: result.insertedId });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear escala', detalle: err.message });
  }
});

// Obtener todas
router.get('/', async (req, res) => {
  const db = getDb();
  try {
    const escalas = await db.collection('escalas').find().toArray();
    res.json(escalas);
  } catch (err) {
    res.status(500).json({ error: 'Error al listar escalas' });
  }
});

// Obtener por ID
router.post('/get', async (req, res) => {
  const db = getDb();
  const { id } = req.body;

  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const escala = await db.collection('escalas').findOne({ _id: new ObjectId(id) });
    if (!escala) return res.status(404).json({ error: 'Escala no encontrada' });
    res.json(escala);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener escala', detalle: err.message });
  }
});

// Actualizar
router.put('/update', async (req, res) => {
  const db = getDb();
  const { id, nombre, valores, puntos } = req.body;

  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  const actualizaciones = {};
  if (nombre) actualizaciones.nombre = nombre;
  if (Array.isArray(valores)) actualizaciones.valores = valores;
  if (Array.isArray(puntos)) actualizaciones.puntos = puntos;

  try {
    const result = await db.collection('escalas').updateOne(
      { _id: new ObjectId(id) },
      { $set: actualizaciones }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({ error: 'Escala no encontrada o sin cambios' });
    }

    const actualizada = await db.collection('escalas').findOne({ _id: new ObjectId(id) });
    res.json({ mensaje: 'Escala actualizada', data: actualizada });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar escala', detalle: err.message });
  }
});

// Eliminar
router.delete('/delete', async (req, res) => {
  const db = getDb();
  const { id } = req.body;

  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const result = await db.collection('escalas').deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Escala no encontrada' });
    }
    res.json({ mensaje: 'Escala eliminada' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar escala' });
  }
});

module.exports = router;
