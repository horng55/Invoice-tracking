// Local SQLite database configuration
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Load local .env for development without requiring an extra dependency.
const envPath = path.resolve(__dirname, '../.env');
if (fs.existsSync(envPath)) {
  require('node:process').loadEnvFile(envPath);
}

const configuredPath = process.env.SQLITE_PATH || './data/invoice.db';
const databasePath = configuredPath === ':memory:'
  ? configuredPath
  : path.resolve(__dirname, '..', configuredPath);
if (databasePath !== ':memory:') {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
}

const db = new Database(databasePath);
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

function testConnection() {
  try {
    db.prepare('SELECT 1').get();
    console.log('Database connected successfully! (SQLite)');
    console.log(`Database file: ${databasePath}`);
  } catch (err) {
    console.error('Database connection failed:', err);
    process.exit(1);
  }
}

module.exports = { db, testConnection, databasePath };
