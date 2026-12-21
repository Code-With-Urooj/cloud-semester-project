const express = require('express');
const { db } = require('../db/database');

const router = express.Router();

/**
 * GET /api/products
 * Optional query params: featured=true, category, search
 */
router.get('/', (req, res) => {
  try {
    const { featured, category, search } = req.query;
    const conditions = [];
    const params = [];

    if (featured === 'true') {
      conditions.push('is_featured = 1');
    }
    if (category && category !== 'All') {
      conditions.push('category = ?');
      params.push(category);
    }
    if (search && search.trim()) {
      conditions.push('(LOWER(name) LIKE ? OR LOWER(description) LIKE ?)');
      const q = `%${search.trim().toLowerCase()}%`;
      params.push(q, q);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const products = db
      .prepare(`SELECT * FROM products ${whereClause} ORDER BY is_featured DESC, id ASC`)
      .all(...params);

    res.json({ products });
  } catch (err) {
    console.error('Error fetching products:', err);
    res.status(500).json({ error: 'Failed to load desserts.' });
  }
});

/**
 * GET /api/products/:id
 */
router.get('/:id', (req, res) => {
  try {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!product) {
      return res.status(404).json({ error: 'Dessert not found.' });
    }
    res.json({ product });
  } catch (err) {
    console.error('Error fetching product:', err);
    res.status(500).json({ error: 'Failed to load dessert.' });
  }
});

module.exports = router;
