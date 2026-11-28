require('dotenv').config();
const { openDatabase } = require('./database');

function migrateDatabase() {
  const db = openDatabase();
  try {
    console.log('Database migration completed successfully.');
  } finally {
    db.close();
  }
}

if (require.main === module) {
  migrateDatabase();
}

module.exports = { migrateDatabase };
