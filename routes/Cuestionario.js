// back-clima-laboral/cuestionarios/routes/Cuestionario.js
const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');

const TIPOS = ['CLIMA', 'NOM035', 'MIXTO'];

// Fórmula de muestra recomendada (NOM-035)
function calcularMuestra(N) {
  const Nnum = Number(N || 0);
  if (!Nnum || Nnum <= 0) return 0;
  const num = Nnum * 0.9604;
  const den = (0.0025 * (Nnum - 1)) + 0.9604;
  return Math.ceil(num / den);
}

// --------- Crear cuestionario ----------
router.post('/', async (req, res) => {
  const db = getDb();
  const {
    clienteId,
    tipo,
    nombre,
    limiteCuestionarios, // opcional
    requiereMuestra,     // opcional (bool)
    poblacion            // opcional (para calcular muestra)
  } = req.body;

  if (!clienteId || !tipo || !nombre) {
    return res.status(400).json({ error: 'clienteId, tipo y nombre son obligatorios' });
  }
  if (!ObjectId.isValid(clienteId)) {
    return res.status(400).json({ error: 'clienteId inválido' });
  }
  if (!TIPOS.includes(tipo)) {
    return res.status(400).json({ error: 'tipo debe ser CLIMA, NOM035 o MIXTO' });
  }

  try {
    const existeCliente = await db.collection('clientes').findOne({ _id: new ObjectId(clienteId) });
    if (!existeCliente) return res.status(404).json({ error: 'Cliente no encontrado' });

    const muestra = calcularMuestra(poblacion);
    let limite = Number(limiteCuestionarios ?? 0);

    // Si se proporciona población y NO se proporciona límite → usar muestra
    if (poblacion && (limiteCuestionarios === undefined || limiteCuestionarios === null || limiteCuestionarios === '')) {
      limite = muestra;
    }

    // Si se proporciona límite, validar que no sea menor a la muestra (si hay población)
    if (poblacion && limite > 0 && limite < muestra) {
      return res.status(400).json({
        error: `El límite (${limite}) no puede ser menor a la muestra recomendada (${muestra}).`
      });
    }

    const nuevo = {
      clienteId: new ObjectId(clienteId),
      tipo, // CLIMA | NOM035 | MIXTO
      nombre,
      fechaCreacion: new Date(),
      limiteCuestionarios: Number(limite || 0), // 0 = sin límite
      requiereMuestra: !!requiereMuestra,
      poblacion: Number(poblacion || 0),
      muestraRecomendada: muestra
    };

    const result = await db.collection('cuestionarios').insertOne(nuevo);
    res.status(201).json({ mensaje: 'Cuestionario creado', id: result.insertedId, muestraRecomendada: muestra });
  } catch (err) {
    res.status(500).json({ error: 'Error al crear cuestionario', detalle: err.message });
  }
});

// --------- Listar ----------
router.get('/', async (_req, res) => {
  try {
    const db = getDb();
    const qs = await db.collection('cuestionarios')
      .find({})
      .project({ nombre: 1, tipo: 1, fechaCreacion: 1, limiteCuestionarios: 1, poblacion: 1, muestraRecomendada: 1, clienteId: 1 })
      .sort({ fechaCreacion: -1 })
      .toArray();
    res.json(qs);
  } catch (err) {
    res.status(500).json({ error: 'Error al listar cuestionarios', detalle: err.message });
  }
});

// --------- Obtener por ID ----------
router.post('/get', async (req, res) => {
  const db = getDb();
  const { id } = req.body;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const cuestionario = await db.collection('cuestionarios').findOne(
      { _id: new ObjectId(id) },
      { projection: { nombre: 1, tipo: 1, limiteCuestionarios: 1, poblacion: 1, muestraRecomendada: 1, clienteId: 1, fechaCreacion: 1 } }
    );
    if (!cuestionario) return res.status(404).json({ error: 'Cuestionario no encontrado' });
    res.json(cuestionario);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener cuestionario', detalle: err.message });
  }
});

// --------- Actualizar (nombre, tipo, límite, población) ----------
router.put('/update', async (req, res) => {
  const db = getDb();
  const { id, nombre, tipo, limiteCuestionarios, poblacion } = req.body;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  const set = {};
  if (nombre) set.nombre = nombre;
  if (tipo) {
    if (!TIPOS.includes(tipo)) {
      return res.status(400).json({ error: 'tipo debe ser CLIMA, NOM035 o MIXTO' });
    }
    set.tipo = tipo;
  }

  if (poblacion !== undefined) {
    const muestra = calcularMuestra(poblacion);
    set.poblacion = Number(poblacion || 0);
    set.muestraRecomendada = muestra;

    // Si me mandaron límite también: validar
    if (limiteCuestionarios !== undefined) {
      const lim = Number(limiteCuestionarios || 0);
      if (set.poblacion > 0 && lim > 0 && lim < muestra) {
        return res.status(400).json({
          error: `El límite (${lim}) no puede ser menor a la muestra recomendada (${muestra}).`
        });
      }
      set.limiteCuestionarios = lim;
    } else {
      // Si no mandan límite y antes era 0, podríamos poner la muestra, pero por no
      // sorprender, dejamos como está salvo que el front quiera forzar.
    }
  } else if (limiteCuestionarios !== undefined) {
    set.limiteCuestionarios = Number(limiteCuestionarios || 0);
  }

  try {
    const r = await db.collection('cuestionarios').updateOne({ _id: new ObjectId(id) }, { $set: set });
    if (!r.matchedCount) return res.status(404).json({ error: 'Cuestionario no encontrado' });
    res.json({ mensaje: 'Cuestionario actualizado' });
  } catch (err) {
    res.status(500).json({ error: 'Error al actualizar cuestionario', detalle: err.message });
  }
});

// --------- Eliminar ----------
router.delete('/delete', async (req, res) => {
  const db = getDb();
  const { id } = req.body;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    const r = await db.collection('cuestionarios').deleteOne({ _id: new ObjectId(id) });
    if (!r.deletedCount) return res.status(404).json({ error: 'Cuestionario no encontrado' });
    await db.collection('secciones').deleteMany({ cuestionarioId: new ObjectId(id) });
    res.json({ mensaje: 'Cuestionario y secciones eliminadas' });
  } catch (err) {
    res.status(500).json({ error: 'Error al eliminar cuestionario', detalle: err.message });
  }
});

// --------- GET /cuestionarios/:id/secciones?populate=true ----------
router.get('/:id/secciones', async (req, res) => {
  const db = getDb();
  const { id } = req.params;
  const { populate } = req.query;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'ID inválido' });

  try {
    if (String(populate).toLowerCase() !== 'true') {
      const secciones = await db
        .collection('secciones')
        .find({ cuestionarioId: new ObjectId(id) })
        .sort({ numero: 1 })
        .toArray();
      return res.json(secciones);
    }

    const secciones = await db.collection('secciones').aggregate([
      { $match: { cuestionarioId: new ObjectId(id) } },
      { $sort: { numero: 1 } },
      { $unwind: '$reactivos' },
      // Lookup CLIMA
      {
        $lookup: {
          from: 'reactivos',
          let: { rid: '$reactivos.reactivoId', cat: '$reactivos.catalogo' },
          pipeline: [
            { $match: { $expr: { $and: [ { $eq: ['$$cat', 'CLIMA'] }, { $eq: ['$_id', '$$rid'] } ] } } },
            { $lookup: { from: 'dimensiones', localField: 'dimensionId', foreignField: '_id', as: 'dimension' } },
            { $unwind: '$dimension' },
            { $lookup: { from: 'escalas', localField: 'escalaId', foreignField: '_id', as: 'escala' } },
            { $unwind: { path: '$escala', preserveNullAndEmptyArrays: true } },
            { $project: {
                _id: 1, texto: 1, esAbierta: 1,
                dimension: { _id: '$dimension._id', nombre: '$dimension.nombre', tipo: '$dimension.tipo' },
                escala: '$escala',
                catalogo: { $literal: 'CLIMA' }
            } }
          ],
          as: 'clima'
        }
      },
      // Lookup NOM035
      {
        $lookup: {
          from: 'nom035_reactivos',
          let: { rid: '$reactivos.reactivoId', cat: '$reactivos.catalogo' },
          pipeline: [
            { $match: { $expr: { $and: [ { $eq: ['$$cat', 'NOM035'] }, { $eq: ['$_id', '$$rid'] } ] } } },
            { $project: {
                _id: 1, texto: 1, numero: 1, seccionId: 1, dominio: 1, categoria: 1, dimension: 1,
                catalogo: { $literal: 'NOM035' }, esAbierta: { $literal: false }, escala: null
            } }
          ],
          as: 'nom'
        }
      },
      {
        $addFields: {
          detalle: {
            $cond: [
              { $gt: [ { $size: '$clima' }, 0 ] },
              { $arrayElemAt: ['$clima', 0] },
              { $arrayElemAt: ['$nom', 0] }
            ]
          }
        }
      },
      { $project: {
          _id: 1, numero: 1, titulo: 1, cuestionarioId: 1,
          item: {
            _id: '$detalle._id',
            texto: '$detalle.texto',
            esAbierta: '$detalle.esAbierta',
            dimension: '$detalle.dimension',
            escala: '$detalle.escala',
            catalogo: '$detalle.catalogo',
            orden: '$reactivos.orden'
          }
        }
      },
      { $sort: { numero: 1, 'item.orden': 1 } },
      { $group: {
          _id: '$_id',
          numero: { $first: '$numero' },
          titulo: { $first: '$titulo' },
          cuestionarioId: { $first: '$cuestionarioId' },
          reactivos: { $push: '$item' }
        }
      },
      { $sort: { numero: 1 } }
    ]).toArray();

    res.json(secciones);
  } catch (err) {
    res.status(500).json({ error: 'Error al obtener secciones', detalle: err.message });
  }
});

module.exports = router;
