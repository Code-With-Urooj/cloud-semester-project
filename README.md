# Yummy Desserts — Website Prototype

A simple, responsive full-stack food ordering website prototype for **Yummy Desserts**, built for **CS-417L (Cloud Computing Lab)**.

## Features Implemented

### Customer Website
- **Homepage (`/`)**: Yummy Desserts branding, navigation bar, hero section, welcome message, featured desserts, and shop contact footer.
- **Dessert Catalogue (`/catalogue`)**: Browse all desserts with category filters, live search, prices in PKR, and **Add to Cart**.
- **Shopping Cart (Slide-over Drawer & Checkout)**: Add/remove items, increase/decrease quantities, automatic subtotal/total calculation, empty-cart state, persisted in `localStorage`.
- **Checkout (`/checkout`)**: Customer Name, Phone Number, Delivery Address, Order Summary, Total Amount, **Cash on Delivery** payment method, server-side input validation, and order confirmation with a unique Order ID (e.g., `YD-2026-1001`).
- **Order Tracking (`/track`)**: Enter an Order ID to view the live status timeline (`Pending` → `Preparing` → `Ready` → `Delivered`) and ordered items.

### Admin Dashboard (`/admin`)
- **Admin Authentication**: Session-based login backed by `admin_accounts` in SQLite (seeded from `.env`).
- **Overview Cards**: Total Products, Total Orders, Pending Orders, Completed Orders.
- **Product Management**: Add new desserts, edit existing desserts, delete desserts, update prices/descriptions, and set image URLs or upload image files.
- **Order Management**: View all customer orders, customer details, ordered items & quantities, order date, total amount, and update order status (`Pending`, `Preparing`, `Ready`, `Delivered`).

## Technology Stack

- **Backend**: Node.js, Express.js, `express-session`, `bcryptjs`, `multer`
- **Database**: SQLite via `better-sqlite3`
- **Frontend**: HTML5, CSS3, Vanilla JavaScript

## Database Schema

Relational SQLite tables in `db/yummy_desserts.db`:
- `customers` (`id`, `name`, `phone`, `address`, `created_at`)
- `products` (`id`, `name`, `description`, `price_pkr`, `image_url`, `category`, `is_featured`, `created_at`, `updated_at`)
- `orders` (`id`, `order_code`, `customer_id`, `customer_name`, `phone`, `address`, `payment_method`, `status`, `total_amount_pkr`, `created_at`, `updated_at`)
- `order_items` (`id`, `order_id`, `product_id`, `product_name`, `quantity`, `unit_price_pkr`, `subtotal_pkr`)
- `admin_accounts` (`id`, `username`, `password_hash`, `role`, `created_at`)

## Local Setup & Execution

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` (already created for local demo) and adjust if needed:
   ```env
   PORT=3456
   SESSION_SECRET=yummy-desserts-dev-secret-change-in-production
   DB_PATH=./db/yummy_desserts.db
   ADMIN_USERNAME=admin
   ADMIN_PASSWORD=yummyadmin123
   ```

3. **Initialize & seed the database**:
   ```bash
   npm run init-db
   ```

4. **Start the server**:
   ```bash
   npm start
   ```

5. **Open in browser**:
   - Customer Storefront: `http://localhost:3456`
   - Dessert Catalogue: `http://localhost:3456/catalogue`
   - Order Tracking: `http://localhost:3456/track` (sample order: `YD-2026-1001`)
   - Admin Dashboard: `http://localhost:3456/admin`
