require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const { initializeDatabase } = require('./db/init');

const productsRouter = require('./routes/products');
const ordersRouter = require('./routes/orders');
const adminRouter = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure database tables and sample data exist on startup
initializeDatabase();

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    secret: process.env.SESSION_SECRET || 'yummy-desserts-dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 1000 * 60 * 60 * 8, // 8 hours
    },
  })
);

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'public')));

// REST API routes
app.use('/api/products', productsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/admin', adminRouter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Yummy Desserts API' });
});

// Clean page routes
app.get('/catalogue', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'catalogue.html'));
});
app.get('/checkout', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'checkout.html'));
});
app.get('/track', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'track.html'));
});
app.get('/admin', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// Global error handler (including multer file validation errors)
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err.message);
  res.status(400).json({ error: err.message || 'An unexpected error occurred.' });
});

const server = app.listen(PORT, () => {
  console.log(`Yummy Desserts server running at http://localhost:${PORT}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Set a different PORT in .env (e.g., PORT=3456).`);
  } else {
    console.error('Server error:', err);
  }
  process.exit(1);
});
