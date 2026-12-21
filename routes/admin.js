const express = require('express');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const { db } = require('../db/database');

const router = express.Router();

const ALLOWED_STATUSES = ['Pending', 'Preparing', 'Ready', 'Delivered'];

const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const safeBase = path
      .basename(file.originalname, ext)
      .replace(/[^a-zA-Z0-9_-]/g, '-')
      .slice(0, 40);
    cb(null, `${Date.now()}-${safeBase}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (.png, .jpg, .jpeg, .webp, .gif) are allowed.'));
    }
  },
});

/**
 * Middleware to ensure the request is from an authenticated admin session.
 */
function requireAdmin(req, res, next) {
  if (!req.session || !req.session.admin) {
    return res.status(401).json({ error: 'Unauthorized. Please log in as admin.' });
  }
  next();
}

/**
 * POST /api/admin/login
 */
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  try {
    const admin = db
      .prepare('SELECT id, username, password_hash, role FROM admin_accounts WHERE username = ?')
      .get(username.trim());

    if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    req.session.admin = {
      id: admin.id,
      username: admin.username,
      role: admin.role,
    };

    res.json({
      message: 'Login successful.',
      admin: req.session.admin,
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Failed to log in.' });
  }
});

/**
 * POST /api/admin/logout
 */
router.post('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to log out.' });
    }
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out successfully.' });
  });
});

/**
 * GET /api/admin/me
 */
router.get('/me', (req, res) => {
  if (!req.session || !req.session.admin) {
    return res.status(401).json({ authenticated: false });
  }
  res.json({ authenticated: true, admin: req.session.admin });
});

/**
 * GET /api/admin/stats
 */
router.get('/stats', requireAdmin, (_req, res) => {
  try {
    const totalProducts = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
    const totalOrders = db.prepare('SELECT COUNT(*) AS count FROM orders').get().count;
    const pendingOrders = db
      .prepare("SELECT COUNT(*) AS count FROM orders WHERE status = 'Pending'")
      .get().count;
    const completedOrders = db
      .prepare("SELECT COUNT(*) AS count FROM orders WHERE status = 'Delivered'")
      .get().count;

    res.json({
      stats: {
        totalProducts,
        totalOrders,
        pendingOrders,
        completedOrders,
      },
    });
  } catch (err) {
    console.error('Error loading admin stats:', err);
    res.status(500).json({ error: 'Failed to load dashboard statistics.' });
  }
});

/**
 * GET /api/admin/products
 */
router.get('/products', requireAdmin, (_req, res) => {
  try {
    const products = db.prepare('SELECT * FROM products ORDER BY id DESC').all();
    res.json({ products });
  } catch (err) {
    console.error('Error loading admin products:', err);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

/**
 * Validate product fields for create/update.
 */
function parseProductInput(body, uploadedFile, fallbackImageUrl = '') {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const category = typeof body.category === 'string' && body.category.trim() ? body.category.trim() : 'Desserts';
  const pricePkr = Number(body.price_pkr);
  const isFeatured = body.is_featured === true || body.is_featured === 'true' || body.is_featured === '1' || body.is_featured === 1 ? 1 : 0;

  let imageUrl = typeof body.image_url === 'string' ? body.image_url.trim() : '';
  if (uploadedFile) {
    imageUrl = `/uploads/${uploadedFile.filename}`;
  } else if (!imageUrl) {
    imageUrl = fallbackImageUrl;
  }

  if (name.length < 2 || name.length > 100) {
    return { error: 'Product name must be between 2 and 100 characters.' };
  }
  if (description.length < 5 || description.length > 400) {
    return { error: 'Product description must be between 5 and 400 characters.' };
  }
  if (!Number.isInteger(pricePkr) || pricePkr <= 0) {
    return { error: 'Price in PKR must be a positive whole number.' };
  }
  if (!imageUrl) {
    return { error: 'Please provide an image URL or upload an image file.' };
  }

  return { name, description, category, pricePkr, isFeatured, imageUrl };
}

/**
 * POST /api/admin/products
 */
router.post('/products', requireAdmin, upload.single('imageFile'), (req, res) => {
  const parsed = parseProductInput(req.body || {}, req.file);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  try {
    const result = db
      .prepare(`
        INSERT INTO products (name, description, price_pkr, image_url, category, is_featured)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(
        parsed.name,
        parsed.description,
        parsed.pricePkr,
        parsed.imageUrl,
        parsed.category,
        parsed.isFeatured
      );

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json({ message: 'Dessert added successfully.', product });
  } catch (err) {
    console.error('Error creating product:', err);
    res.status(500).json({ error: 'Failed to create dessert.' });
  }
});

/**
 * PUT /api/admin/products/:id
 */
router.put('/products/:id', requireAdmin, upload.single('imageFile'), (req, res) => {
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Dessert not found.' });
  }

  const parsed = parseProductInput(req.body || {}, req.file, existing.image_url);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  try {
    db.prepare(`
      UPDATE products
      SET name = ?, description = ?, price_pkr = ?, image_url = ?, category = ?, is_featured = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(
      parsed.name,
      parsed.description,
      parsed.pricePkr,
      parsed.imageUrl,
      parsed.category,
      parsed.isFeatured,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    res.json({ message: 'Dessert updated successfully.', product: updated });
  } catch (err) {
    console.error('Error updating product:', err);
    res.status(500).json({ error: 'Failed to update dessert.' });
  }
});

/**
 * DELETE /api/admin/products/:id
 */
router.delete('/products/:id', requireAdmin, (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Dessert not found.' });
    }

    db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    res.json({ message: 'Dessert deleted successfully.' });
  } catch (err) {
    console.error('Error deleting product:', err);
    res.status(500).json({ error: 'Failed to delete dessert.' });
  }
});

/**
 * GET /api/admin/orders
 */
router.get('/orders', requireAdmin, (_req, res) => {
  try {
    const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all();
    const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');

    const enriched = orders.map((order) => ({
      ...order,
      items: getItems.all(order.id),
    }));

    res.json({ orders: enriched });
  } catch (err) {
    console.error('Error loading admin orders:', err);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

/**
 * PATCH /api/admin/orders/:id/status
 */
router.patch('/orders/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body || {};
  if (!ALLOWED_STATUSES.includes(status)) {
    return res.status(400).json({
      error: `Invalid status. Allowed values: ${ALLOWED_STATUSES.join(', ')}.`,
    });
  }

  try {
    const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    db.prepare('UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(
      status,
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    res.json({ message: 'Order status updated.', order: updated });
  } catch (err) {
    console.error('Error updating order status:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

module.exports = router;
