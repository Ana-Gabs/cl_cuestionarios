// Lee el .env del gateway (como lo tenías)
require('dotenv').config({ path: '../gateway/.env' });

const express = require('express');
const cors = require('cors');
const { connectToMongo } = require('./config/db');

const app = express();

app.use(cors());
app.use(express.json());

// Rutas principales del servicio de CUESTIONARIOS
app.use('/dimensiones', require('./routes/Dimension'));
app.use('/cuestionarios', require('./routes/Cuestionario'));

app.use('/reactivos', require('./routes/reactivos'));              // CLIMA
app.use('/nom035-reactivos', require('./routes/nom035Reactivos')); // NOM-035

app.use('/escalas', require('./routes/Escala'));
app.use('/secciones', require('./routes/Seccion'));

// (Opcional) preguntas abiertas si las usas
app.use('/cuestionarios', require('./routes/preguntasAbiertas'));

const PORT = process.env.PORT_CUESTIONARIOS || 3005;

connectToMongo()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor de cuestionarios corriendo en el puerto ${PORT}`);
    });
  })
  .catch((error) => {
    console.error('No se pudo iniciar el servidor:', error);
  });
