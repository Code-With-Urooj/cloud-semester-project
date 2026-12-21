const express = require('express');
const { db } = require('../db/database');

const router = express.Router();

/**
 * Generate a unique human-friendly order code like YD-2026-4821.
 */
function generateOrderCode() {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const num = Math.floor(1000 + Math.random() * 9000);
    const code = `YD-${year}-${num}`;
    const exists = db.prepare('SELECT id FROM orders WHERE order_code = ?').get(code);
    if (!exists) {
      return code;
    }
  }
  return `YD-${year}-${Date.now().toString().slice(-5)}`;
}

/**
 * Validate checkout payload and return sanitized fields or an error message.
 */
function validateCheckoutInput(body) {
  const name = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const address = typeof body.address === 'string' ? body.address.trim() : '';
  const items = Array.isArray(body.items) ? body.items : [];

  if (name.length < 2 || name.length > 100) {
    return { error: 'Please enter a valid customer name (2-100 characters).' };
  }
  if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
    return { error: 'Please enter a valid phone number (7-20 digits).' };
  }
  if (address.length < 5 || address.length > 300) {
    return { error: 'Please enter a complete delivery address (at least 5 characters).' };
  }
  if (items.length === 0) {
    return { error: 'Your cart is empty. Add at least one dessert before placing an order.' };
  }

  for (const item of items) {
    const qty = Number(item.quantity);
    if (!item.productId || !Number.isInteger(qty) || qty < 1 || qty > 50) {
      return { error: 'Invalid item or quantity in cart (must be between 1 and 50).' };
    }
  }

  return { name, phone, address, items };
}

/**
 * POST /api/orders
 * Create a new Cash on Delivery order.
 */
router.post('/', (req, res) => {
  const validation = validateCheckoutInput(req.body || {});
  if (validation.error) {
    return res.status(400).json({ error: validation.error });
  }

  const { name, phone, address, items } = validation;

  try {
    const getProduct = db.prepare('SELECT id, name, price_pkr FROM products WHERE id = ?');
    const resolvedItems = [];
    let totalAmountPkr = 0;

    for (const item of items) {
      const product = getProduct.get(Number(item.productId));
      if (!product) {
        return res.status(400).json({
          error: `Product with ID ${item.productId} is no longer available.`,
        });
      }
      const quantity = Number(item.quantity);
      const subtotalPkr = product.price_pkr * quantity;
      totalAmountPkr += subtotalPkr;
      resolvedItems.push({
        productId: product.id,
        productName: product.name,
        quantity,
        unitPricePkr: product.price_pkr,
        subtotalPkr,
      });
    }

    const orderCode = generateOrderCode();

    const createOrderTx = db.transaction(() => {
      const customerRes = db
        .prepare('INSERT INTO customers (name, phone, address) VALUES (?, ?, ?)')
        .run(name, phone, address);

      const orderRes = db
        .prepare(`
          INSERT INTO orders (order_code, customer_id, customer_name, phone, address, payment_method, status, total_amount_pkr)
          VALUES (?, ?, ?, ?, ?, 'Cash on Delivery', 'Pending', ?)
        `)
        .run(orderCode, customerRes.lastInsertRowid, name, phone, address, totalAmountPkr);

      const insertItem = db.prepare(`
        INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price_pkr, subtotal_pkr)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      for (const item of resolvedItems) {
        insertItem.run(
          orderRes.lastInsertRowid,
          item.productId,
          item.productName,
          item.quantity,
          item.unitPricePkr,
          item.subtotalPkr
        );
      }

      return orderRes.lastInsertRowid;
    });

    const orderId = createOrderTx();
    const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const createdItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);

    res.status(201).json({
      message: 'Order placed successfully!',
      order: {
        ...createdOrder,
        items: createdItems,
      },
    });
  } catch (err) {
    console.error('Error placing order:', err);
    res.status(500).json({ error: 'Unable to place your order right now. Please try again.' });
  }
});

/**
 * GET /api/orders/track/:orderCode
 * Look up an order by its unique order_code.
 */
router.get('/track/:orderCode', (req, res) => {
  try {
    const rawCode = (req.params.orderCode || '').trim().toUpperCase();
    if (!rawCode) {
      return res.status(400).json({ error: 'Please provide an order ID.' });
    }

    const order = db
      .prepare('SELECT * FROM orders WHERE UPPER(order_code) = ?')
      .get(rawCode);

    if (!order) {
      return res.status(404).json({
        error: `No order found with ID "${rawCode}". Please check your order ID and try again.`,
      });
    }

    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id);
    res.json({
      order: {
        ...order,
        items,
      },
    });
  } catch (err) {
    console.error('Error tracking order:', err);
    res.status(500).json({ error: 'Failed to look up order status.' });
  }
});

module.exports = router;
