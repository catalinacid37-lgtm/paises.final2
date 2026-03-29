// src/routes/paises.js
const express = require('express');
const router = express.Router();
const pool = require('../db/pool');
const Cursor = require('pg-cursor');

// GET /paises?limit=5&offset=0
router.get('/paises', async (req, res) => {
  const limit = parseInt(req.query.limit) || 5;
  const offset = parseInt(req.query.offset) || 0;

  try {
    const client = await pool.connect();
    const query = `
      SELECT p.nombre, p.continente, p.poblacion, pp.pib_2019, pp.pib_2020
      FROM paises p
      JOIN paises_pib pp ON p.id = pp.id_pais
      ORDER BY p.nombre
      OFFSET $1 LIMIT $2
    `;
    const cursor = client.query(new Cursor(query, [offset, limit]));

    cursor.read(limit, (err, rows) => {
      client.release();
      if (err) return res.status(500).json({ error: err.message });
      res.json(rows);
    });

  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// POST /paises
router.post('/paises', async (req, res) => {
  const { nombre, continente, poblacion, pib_2019, pib_2020 } = req.body;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Insert pais
    const { rows } = await client.query(
      'INSERT INTO paises(nombre, continente, poblacion) VALUES($1,$2,$3) RETURNING id',
      [nombre, continente, poblacion]
    );
    const idPais = rows[0].id;

    // Insert PIB
    await client.query(
      'INSERT INTO paises_pib(id_pais, pib_2019, pib_2020) VALUES($1,$2,$3)',
      [idPais, pib_2019, pib_2020]
    );

    // Insert registro en paises_data_web
    await client.query(
      'INSERT INTO paises_data_web(id_pais, accion) VALUES($1,1)',
      [idPais]
    );

    await client.query('COMMIT');
    res.status(201).json({ message: 'País agregado', id: idPais });

  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

// DELETE /paises/:nombre
router.delete('/paises/:nombre', async (req, res) => {
  const { nombre } = req.params;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Obtener ID del país
    const { rows } = await client.query('SELECT id FROM paises WHERE nombre=$1', [nombre]);
    if (rows.length === 0) throw new Error('País no encontrado');
    const idPais = rows[0].id;

    // Eliminar registros
    await client.query('DELETE FROM paises_pib WHERE id_pais=$1', [idPais]);
    await client.query('DELETE FROM paises WHERE id=$1', [idPais]);

    // Insertar en tabla de control
    await client.query('INSERT INTO paises_data_web(id_pais, accion) VALUES($1,0)', [idPais]);

    await client.query('COMMIT');
    res.json({ message: 'País eliminado' });

  } catch (e) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: e.message });
  } finally {
    client.release();
  }
});

module.exports = router;
