require('dotenv').config();
const bcrypt = require('bcryptjs');
const { db, createTables } = require('./database');

const SAMPLE_PRODUCTS = [
  {
    name: 'Chocolate Cake',
    description: 'Rich double-layer Belgian chocolate sponge frosted with silky dark chocolate ganache.',
    price_pkr: 2400,
    image_url: '/images/chocolate-cake.png',
    category: 'Cakes',
    is_featured: 1,
  },
  {
    name: 'Red Velvet Cake',
    description: 'Soft crimson cocoa sponge layered with smooth, tangy cream cheese frosting.',
    price_pkr: 2650,
    image_url: '/images/red-velvet-cake.png',
    category: 'Cakes',
    is_featured: 1,
  },
  {
    name: 'Chocolate Brownies',
    description: 'Fudgy, crackle-top dark chocolate brownies baked fresh with roasted walnuts (Box of 4).',
    price_pkr: 950,
    image_url: '/images/chocolate-brownies.png',
    category: 'Brownies & Cookies',
    is_featured: 1,
  },
  {
    name: 'Strawberry Cheesecake',
    description: 'Creamy baked New York cheesecake topped with sweet strawberry compote and fresh berries.',
    price_pkr: 2200,
    image_url: '/images/strawberry-cheesecake.png',
    category: 'Cakes',
    is_featured: 1,
  },
  {
    name: 'Chocolate Cupcakes',
    description: 'Moist chocolate cupcakes crowned with whipped chocolate buttercream swirls (Box of 6).',
    price_pkr: 1350,
    image_url: '/images/chocolate-cupcakes.png',
    category: 'Cupcakes & Donuts',
    is_featured: 0,
  },
  {
    name: 'Donuts',
    description: 'Fluffy glazed and chocolate-dipped artisanal ring donuts with colorful sprinkles (Box of 6).',
    price_pkr: 1100,
    image_url: '/images/donuts.png',
    category: 'Cupcakes & Donuts',
    is_featured: 0,
  },
  {
    name: 'Chocolate Cookies',
    description: 'Warm, chewy butter cookies loaded with melting milk and dark chocolate chunks (Box of 6).',
    price_pkr: 850,
    image_url: '/images/chocolate-cookies.png',
    category: 'Brownies & Cookies',
    is_featured: 0,
  },
  {
    name: 'Ice Cream Sundae',
    description: 'Creamy vanilla bean and chocolate scoops drizzled with hot fudge, nuts, and a cherry on top.',
    price_pkr: 650,
    image_url: '/images/ice-cream-sundae.png',
    category: 'Frozen Treats',
    is_featured: 0,
  },
];

/**
 * Initialize tables and seed default data if empty.
 */
function initializeDatabase() {
  createTables();

  // Seed admin account from environment variables
  const adminUsername = process.env.ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'yummyadmin123';
  const existingAdmin = db
    .prepare('SELECT id FROM admin_accounts WHERE username = ?')
    .get(adminUsername);

  if (!existingAdmin) {
    const passwordHash = bcrypt.hashSync(adminPassword, 10);
    db.prepare('INSERT INTO admin_accounts (username, password_hash, role) VALUES (?, ?, ?)').run(
      adminUsername,
      passwordHash,
      'admin'
    );
    console.log(`Seeded admin account: ${adminUsername}`);
  }

  // Seed sample products if none exist
  const productCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (productCount === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (name, description, price_pkr, image_url, category, is_featured)
      VALUES (@name, @description, @price_pkr, @image_url, @category, @is_featured)
    `);
    const insertMany = db.transaction((products) => {
      for (const product of products) {
        insertProduct.run(product);
      }
    });
    insertMany(SAMPLE_PRODUCTS);
    console.log(`Seeded ${SAMPLE_PRODUCTS.length} sample dessert products.`);
  }

  // Seed one sample demonstration order if no orders exist
  const orderCount = db.prepare('SELECT COUNT(*) AS count FROM orders').get().count;
  if (orderCount === 0) {
    const chocolateCake = db.prepare('SELECT id, name, price_pkr FROM products WHERE name = ?').get('Chocolate Cake');
    const brownies = db.prepare('SELECT id, name, price_pkr FROM products WHERE name = ?').get('Chocolate Brownies');

    if (chocolateCake && brownies) {
      const seedOrderTx = db.transaction(() => {
        const customerResult = db
          .prepare('INSERT INTO customers (name, phone, address) VALUES (?, ?, ?)')
          .run('Ayesha Khan', '0300-1234567', 'House 14, Street 6, F-7/2, Islamabad');

        const total = chocolateCake.price_pkr + brownies.price_pkr * 2;
        const orderResult = db
          .prepare(`
            INSERT INTO orders (order_code, customer_id, customer_name, phone, address, payment_method, status, total_amount_pkr)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `)
          .run(
            'YD-2026-1001',
            customerResult.lastInsertRowid,
            'Ayesha Khan',
            '0300-1234567',
            'House 14, Street 6, F-7/2, Islamabad',
            'Cash on Delivery',
            'Preparing',
            total
          );

        const insertItem = db.prepare(`
          INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price_pkr, subtotal_pkr)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        insertItem.run(
          orderResult.lastInsertRowid,
          chocolateCake.id,
          chocolateCake.name,
          1,
          chocolateCake.price_pkr,
          chocolateCake.price_pkr
        );
        insertItem.run(
          orderResult.lastInsertRowid,
          brownies.id,
          brownies.name,
          2,
          brownies.price_pkr,
          brownies.price_pkr * 2
        );
      });

      seedOrderTx();
      console.log('Seeded demonstration order: YD-2026-1001');
    }
  }
}

if (require.main === module) {
  initializeDatabase();
  console.log('Database initialization complete.');
  process.exit(0);
}

module.exports = { initializeDatabase };
