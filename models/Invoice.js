// Invoice model - handles all database operations for invoices (SQLite)
const { db } = require('../config/db');

class Invoice {
  static generateInvoiceNumber() {
    const formatter = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Phnom_Penh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    const todayDate = formatter.format(new Date());
    const todayCompact = todayDate.replace(/-/g, '');

    const row = db.prepare(
      `SELECT COALESCE(
          MAX(CAST(SUBSTR(invoice_number, -3) AS INTEGER)),
          0
        ) AS last_sequence
       FROM invoices
       WHERE DATE(created_at, '+7 hours') = DATE(?)
         AND invoice_number LIKE ?`
    ).get(todayDate, `INV-${todayCompact}-%`);

    const nextSequence = Number(row?.last_sequence || 0) + 1;
    const sequenceNumber = String(nextSequence).padStart(3, '0');
    return `INV-${todayCompact}-${sequenceNumber}`;
  }

  static async create(invoiceData) {
    const saveInvoice = db.transaction((data) => {
      const invoiceNumber = this.generateInvoiceNumber();
      const invoiceResult = db.prepare(
        `INSERT INTO invoices (invoice_number, customer_name, total_amount, created_at, updated_at)
         VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
      ).run(invoiceNumber, data.customerName, data.totalAmount);

      const invoiceId = Number(invoiceResult.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO invoice_items
          (invoice_id, product_id, sku, description, item_name, quantity, unit_type, original_unit, price, subtotal, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`
      );

      for (const item of data.items) {
        insertItem.run(
          invoiceId,
          item.productId || null,
          item.sku || '',
          item.description || '',
          item.name,
          item.quantity,
          item.unitType || null,
          item.originalUnit || '',
          item.price,
          item.subtotal
        );
      }

      return {
        success: true,
        invoiceId,
        invoiceNumber,
        message: 'Invoice saved successfully'
      };
    });

    return saveInvoice(invoiceData);
  }

  static async getAllInvoices() {
    return db.prepare(
      `SELECT id, invoice_number, customer_name, total_amount, created_at
       FROM invoices
       ORDER BY created_at DESC`
    ).all();
  }

  static async getInvoiceById(id) {
    const invoice = db.prepare(
      `SELECT id, invoice_number, customer_name, total_amount, created_at
       FROM invoices
       WHERE id = ?`
    ).get(id);

    if (!invoice) {
      return null;
    }

    const items = db.prepare(
      `SELECT sku, description, item_name, quantity, price, subtotal, unit_type, original_unit
       FROM invoice_items
       WHERE invoice_id = ?
       ORDER BY product_id`
    ).all(id);

    return { ...invoice, items };
  }

  static async addProduct(productData) {
    const result = db.prepare(
      `INSERT INTO products
        (sku, product_name, description, bag_price, streamer_price, box_price, ctn_price, middle_unit, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`
    ).run(
      productData.sku,
      productData.productName,
      productData.description,
      productData.bagPrice,
      productData.streamerPrice,
      productData.boxPrice,
      productData.ctnPrice,
      productData.middleUnit
    );

    return {
      success: true,
      productId: Number(result.lastInsertRowid),
      message: 'Product added successfully'
    };
  }

  static async getAllProducts() {
    return db.prepare('SELECT * FROM products ORDER BY id ASC').all();
  }

  static async getProductBySku(sku) {
    return db.prepare('SELECT * FROM products WHERE sku = ?').get(sku) || null;
  }

  static async getProductById(id) {
    return db.prepare('SELECT * FROM products WHERE id = ?').get(id) || null;
  }

  static async updateProduct(id, productData) {
    const result = db.prepare(
      `UPDATE products
       SET product_name = ?,
           description = ?,
           bag_price = ?,
           streamer_price = ?,
           box_price = ?,
           ctn_price = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`
    ).run(
      productData.productName,
      productData.description,
      productData.bagPrice,
      productData.streamerPrice,
      productData.boxPrice,
      productData.ctnPrice,
      id
    );

    return {
      success: true,
      message: 'Product updated successfully',
      affectedRows: result.changes
    };
  }

  static async deleteProduct(id) {
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    return {
      success: true,
      message: 'Product deleted successfully',
      affectedRows: result.changes
    };
  }

  static async deleteInvoice(id) {
    const result = db.prepare('DELETE FROM invoices WHERE id = ?').run(id);
    return {
      success: true,
      message: 'Invoice deleted successfully',
      affectedRows: result.changes
    };
  }
}

module.exports = Invoice;
