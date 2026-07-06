// Main Express server for Invoice Application
const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const { testConnection, db } = require('./config/db');
const invoiceRoutes = require('./routes/invoices');
const productRoutes = require('./routes/products');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/invoices', invoiceRoutes);
app.use('/api/products', productRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/invoices', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'invoices.html'));
});

app.get('/invoice/:id', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'invoice-detail.html'));
});

app.get('/report', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'report.html'));
});

app.get('/backup', (req, res) => {
  res.status(501).json({
    success: false,
    message: 'Stop the application and copy data/invoice.db to create a backup.'
  });
});

app.get('/products', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'products.html'));
});

app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({
    success: false,
    message: 'Server error',
    error: err.message
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found'
  });
});

function ensureColumn(tableName, columnName, definition) {
  const columns = db.prepare(`PRAGMA table_info(\`${tableName}\`)`).all();
  if (!columns.some((column) => column.name === columnName)) {
    db.exec(`ALTER TABLE \`${tableName}\` ADD COLUMN \`${columnName}\` ${definition}`);
  }
}

function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      product_name TEXT NOT NULL,
      description TEXT,
      bag_price NUMERIC DEFAULT 0,
      streamer_price NUMERIC DEFAULT 0,
      box_price NUMERIC DEFAULT 0,
      ctn_price NUMERIC DEFAULT 0,
      middle_unit TEXT NOT NULL CHECK (middle_unit IN ('BOX', 'LINER')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_number TEXT UNIQUE NOT NULL,
      customer_name TEXT NOT NULL,
      total_amount NUMERIC NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS invoice_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      invoice_id INTEGER NOT NULL,
      product_id INTEGER,
      sku TEXT,
      description TEXT,
      item_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_type TEXT CHECK (unit_type IN ('BAG', 'STREAMER', 'BOX', 'LINER', 'CTN', 'FOC')),
      original_unit TEXT,
      price NUMERIC NOT NULL,
      subtotal NUMERIC NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (invoice_id) REFERENCES invoices(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );
  `);

  const columnsToAdd = [
    { name: 'product_id', definition: 'INTEGER REFERENCES products(id)' },
    { name: 'sku', definition: 'TEXT' },
    { name: 'description', definition: 'TEXT' },
    {
      name: 'unit_type',
      definition: "TEXT CHECK (unit_type IN ('BAG', 'STREAMER', 'BOX', 'LINER', 'CTN', 'FOC'))"
    },
    { name: 'original_unit', definition: 'TEXT' }
  ];

  for (const column of columnsToAdd) {
    ensureColumn('invoice_items', column.name, column.definition);
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_sku ON products(sku);
    CREATE INDEX IF NOT EXISTS idx_product_name ON products(product_name);
    CREATE INDEX IF NOT EXISTS idx_invoice_number ON invoices(invoice_number);
    CREATE INDEX IF NOT EXISTS idx_customer_name ON invoices(customer_name);
    CREATE INDEX IF NOT EXISTS idx_invoice_date ON invoices(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_invoice_id ON invoice_items(invoice_id);
    CREATE INDEX IF NOT EXISTS idx_product_id ON invoice_items(product_id);
  `);
}

function start() {
  try {
    testConnection();
    initializeSchema();

    const server = app.listen(PORT, () => {
      console.log(`Server running at http://localhost:${PORT}`);
      console.log('Press Ctrl+C to stop the server');
    });

    server.on('error', (err) => {
      if (err && err.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use.`);
        console.error(`Close the other app using port ${PORT} or set PORT in .env.`);
      } else {
        console.error('Server failed to bind port:', err);
      }
      process.exit(1);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
