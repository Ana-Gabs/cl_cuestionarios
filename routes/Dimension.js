const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');

// Crear dimensión
router.post('/', async (req, res) => {
  const db = getDb();
  const { nombre, descripcion, tipo } = req.body;

  if (!nombre || !descripcion || !tipo || !['CLIMA', 'NOM035'].includes(tipo)) {
    return res.status(400).json({ error: 'nombre, descripcion y tipo (CLIMA/NOM035) son obligatorios' });
  }

  if (!nombre || !descripcion) {
    return res.status(400).json({ error: 'nombre y descripcion son obligatorios' });
  }

  try {
    const existe = await db.collection('dimensiones').findOne({ nombre });
    if (existe) {
      return res.status(409).json({ error: 'Ya existe una dimensión con ese nombre' });
    }

    const nueva = { nombre, descripcion, tipo };
    const result = await db.collection('dimensiones').insertOne(nueva);
    res.status(201).json({ mensaje: 'Dimensión creada', id: result.insertedId });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear dimensión', detalle: err.message });
  }
});

// Obtener todas
router.get('/', async (req, res) => {
  const db = getDb();
  try {
    const dimensiones = await db.collection('dimensiones').find().toArray();
    res.json(dimensiones);
  } catch (err) {
    res.status(500).json({ error: 'Error al listar dimensiones' });
  }
});

// Obtener una por ID
router.post('/get', async (req, res) => {
  const db = getDb();
  const { id } = req.body;

  if (!ObjectId.isValid(id)) {
    return res.status(400).json({ error: 'ID inválido' });
  }

  try {
    const dimension = await db.collection('dimensiones').findOne({ _id: new ObjectId(id) });
    if (!dimension) return res.status(404).json({ error: 'Dimensión no encontrada' });
    res.json(dimension);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener dimensión', detalle: err.message });
  }
});

// Actualizar dimensión
router.put('/update', async (req, res) => {
  const db = getDb();
  const { id, nombre, descripcion, tipo } = req.body;

  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  const actualizaciones = {};
  if (nombre) actualizaciones.nombre = nombre;
  if (descripcion) actualizaciones.descripcion = descripcion;
    if (tipo) actualizaciones.tipo = tipo;

  try {
    const result = await db.collection('dimensiones').updateOne(
      { _id: new ObjectId(id) },
      { $set: actualizaciones }
    );

    if (result.modifiedCount === 0) {
      return res.status(404).json({ error: 'Dimensión no encontrada o sin cambios' });
    }

    const actualizada = await db.collection('dimensiones').findOne({ _id: new ObjectId(id) });
    res.json({ mensaje: 'Dimensión actualizada', data: actualizada });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar dimensión', detalle: err.message });
  }
});

// Eliminar
router.delete('/delete', async (req, res) => {
  const db = getDb();
  const { id } = req.body;

  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const result = await db.collection('dimensiones').deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Dimensión no encontrada' });
    }
    res.json({ mensaje: 'Dimensión eliminada' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar dimensión' });
  }
});

module.exports = router;
