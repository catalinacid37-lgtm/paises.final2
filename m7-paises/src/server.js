// src/server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const pool = require('./db/pool');
const paisesRoutes = require('./routes/paises');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use('/', paisesRoutes);

app.listen(PORT, () => console.log(`Servidor en http://localhost:${PORT}`));
