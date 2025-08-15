// middleware/validator.js

function validarCuestionario(req, res, next) {
  const {
    tipo,
    clienteId,
    dimensiones,
    escalas,
    creadoPor
  } = req.body;

  // Validaciones básicas
  if (!tipo || !['CLIMA_LABORAL', 'NOM035'].includes(tipo)) {
    return res.status(400).json({ error: 'Tipo de cuestionario inválido o no proporcionado' });
  }

  if (!clienteId) {
    return res.status(400).json({ error: 'clienteId es obligatorio' });
  }

  if (!Array.isArray(dimensiones) || dimensiones.length === 0) {
    return res.status(400).json({ error: 'Debe incluir al menos una dimensión' });
  }

  for (const d of dimensiones) {
    if (!d.dimensionId || !d.nombre || !Array.isArray(d.reactivos)) {
      return res.status(400).json({ error: 'Cada dimensión debe tener dimensionId, nombre y reactivos' });
    }
  }

  if (!Array.isArray(escalas) || escalas.length === 0) {
    return res.status(400).json({ error: 'Debe incluir al menos una escala de calificación' });
  }

  if (!creadoPor) {
    return res.status(400).json({ error: 'El campo creadoPor es obligatorio' });
  }

  // Si pasa todas las validaciones
  next();
}

module.exports = {
  validarCuestionario
};
