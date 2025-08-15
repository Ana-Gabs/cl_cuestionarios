// back-clima-laboral/cuestionarios/routes/Seccion.js
const express = require('express');
const router = express.Router();
const { ObjectId } = require('mongodb');
const { getDb } = require('../config/db');

// ---------- helpers ----------
function toObjectId(v) {
  if (!v) return null;
  if (v instanceof ObjectId) return v;
  const s = String(v).trim();
  const m = s.match(/ObjectId\(["']?([0-9a-fA-F]{24})["']?\)/); // soporta ObjectId("...")
  if (m) return new ObjectId(m[1]);
  if (ObjectId.isValid(s)) return new ObjectId(s);
  return null;
}

function normalizeReactivos(input = [], catalogoDefault = 'CLIMA') {
  const out = [];
  for (let i = 0; i < input.length; i++) {
    const it = input[i];
    if (!it) continue;

    if (typeof it === 'string' || it instanceof ObjectId) {
      const rid = toObjectId(it);
      if (!rid) throw new Error(`Reactivo inválido en índice ${i}`);
      out.push({ reactivoId: rid, catalogo: catalogoDefault || 'CLIMA', orden: i + 1 });
      continue;
    }

    if (typeof it === 'object') {
      const rid = it.reactivoId ?? it.reactivo ?? it._id ?? it.idReactivo ?? it.id;
      const oid = toObjectId(rid);
      if (!oid) throw new Error(`Reactivo inválido en índice ${i}`);
      out.push({
        reactivoId: oid,
        catalogo: (it.catalogo || catalogoDefault || 'CLIMA').toUpperCase(),
        orden: Number(it.orden) || i + 1,
      });
      continue;
    }

    throw new Error(`Reactivo inválido en índice ${i}`);
  }
  return out;
}

// ---------- UPSERT (crear/actualizar) ----------
async function upsertSeccion(db, payload) {
  const { numero, titulo, reactivos = [], catalogoDefault } = payload;

  const cuId = toObjectId(payload.cuestionarioId);
  if (!cuId) throw new Error('cuestionarioId inválido');

  const num = Number(numero);
  if (![1, 2, 3, 4].includes(num)) throw new Error('numero de sección inválido (1..4)');

  const norm = normalizeReactivos(reactivos, catalogoDefault);

  const doc = {
    cuestionarioId: cuId,
    numero: String(num),
    titulo: (titulo || '').trim(),
    reactivos: norm,
    actualizadoEn: new Date(),
  };

  await db.collection('secciones').updateOne(
    { cuestionarioId: doc.cuestionarioId, numero: doc.numero },
    { $set: doc, $setOnInsert: { creadoEn: new Date() } },
    { upsert: true }
  );

  return { ok: true };
}

// ---------- RUTAS ----------
router.post('/', async (req, res) => {
  try {
    const db = getDb();
    const result = await upsertSeccion(db, req.body || {});
    res.json(result);
  } catch (err) {
    console.error('[secciones POST] ', err);
    res.status(400).json({ error: err.message || 'Error al registrar la sección' });
  }
});

// Alias para compatibilidad con tu front actual:
router.post('/update', async (req, res) => {
  try {
    const db = getDb();
    const result = await upsertSeccion(db, req.body || {});
    res.json(result);
  } catch (err) {
    console.error('[secciones POST /update] ', err);
    res.status(400).json({ error: err.message || 'Error al actualizar la sección' });
  }
});

// Eliminar (por si ya lo usas):
router.delete('/delete', async (req, res) => {
  try {
    const db = getDb();
    const id = toObjectId(req.body?.id);
    if (!id) return res.status(400).json({ error: 'id inválido' });
    await db.collection('secciones').deleteOne({ _id: id });
    res.json({ ok: true });
  } catch (err) {
    console.error('[secciones DELETE] ', err);
    res.status(400).json({ error: err.message || 'Error al eliminar sección' });
  }
});

/**
 * Listar secciones del cuestionario
 * GET /secciones?cuestionarioId=...&populate=true&tipo=MIXTO|CLIMA|NOM035
 */
router.get('/', async (req, res) => {
  try {
    const db = getDb();
    const cuId = toObjectId(req.query.cuestionarioId);
    if (!cuId) return res.status(400).json({ error: 'cuestionarioId inválido' });

    const populate = String(req.query.populate || '').toLowerCase() === 'true';
    const tipoFiltro = String(req.query.tipo || 'MIXTO').toUpperCase();

    const secciones = await db
      .collection('secciones')
      .find({ cuestionarioId: cuId })
      .sort({ numero: 1 })
      .toArray();

    if (!populate) return res.json(secciones);

    const colClima = db.collection('reactivos');
    const colNom = db.collection('nom035_reactivos');
    const colEscalas = db.collection('escalas');

    const hydrated = [];
    for (const sec of secciones) {
      const items = Array.isArray(sec.reactivos) ? sec.reactivos : [];
      const reactivosHydrated = [];

      for (const r of items) {
        try {
          const catalogo = (r?.catalogo || 'CLIMA').toUpperCase();
          if (['CLIMA', 'NOM035', 'MIXTO'].includes(tipoFiltro) && tipoFiltro !== 'MIXTO') {
            if (catalogo !== tipoFiltro) continue;
          }

          const rid =
            typeof r === 'string' || r instanceof ObjectId
              ? r
              : r.reactivoId ?? r.reactivo ?? r._id ?? r.idReactivo ?? r.id;
          const reactivoId = toObjectId(rid);
          if (!reactivoId) continue;

          let base = null;
          if (catalogo === 'NOM035') {
            base = await colNom.findOne(
              { _id: reactivoId },
              { projection: { texto: 1, seccionId: 1, item: 1 } }
            );
          } else {
            base = await colClima.findOne(
              { _id: reactivoId },
              { projection: { texto: 1, dimensionId: 1, escalaId: 1, escala: 1 } }
            );
          }
          if (!base) continue;

          // Escala solo CLIMA
          let escala = null;
          if (catalogo === 'CLIMA') {
            const escId = toObjectId(base.escalaId);
            if (escId) {
              const esc = await colEscalas.findOne(
                { _id: escId },
                { projection: { nombre: 1, opciones: 1, valores: 1 } }
              );
              if (esc) escala = { _id: esc._id, nombre: esc.nombre, opciones: esc.opciones, valores: esc.valores };
            } else if (base.escala?.nombre) {
              escala = { nombre: base.escala.nombre, opciones: base.escala.opciones, valores: base.escala.valores };
            }
          }

          reactivosHydrated.push({
            reactivoId,
            catalogo,
            orden: r?.orden,
            texto: base.texto,
            seccionId: base.seccionId,
            dimensionId: base.dimensionId,
            item: base.item,
            escala,
          });
        } catch (e) {
          console.warn('[secciones GET] Reactivo omitido:', e?.message);
        }
      }

      hydrated.push({
        _id: sec._id,
        cuestionarioId: sec.cuestionarioId,
        numero: sec.numero,
        titulo: sec.titulo,
        reactivos: reactivosHydrated.sort((a, b) => (a.orden || 0) - (b.orden || 0)),
      });
    }

    res.json(hydrated);
  } catch (err) {
    console.error('[secciones GET] ', err);
    res.status(500).json({ error: 'Error al obtener secciones' });
  }
});

module.exports = router;
