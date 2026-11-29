require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { openDatabase } = require('./database');

function migrateDatabase(dbInstance) {
  const db = dbInstance || openDatabase();
  const shouldClose = !dbInstance;

  try {
    // Ensure migration tracking table exists
    db.exec(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `);

    const migrationsDir = path.join(__dirname, 'migrations');
    if (!fs.existsSync(migrationsDir)) {
      console.log('No migrations directory found.');
      return;
    }

    const files = fs.readdirSync(migrationsDir)
      .filter((file) => file.endsWith('.sql'))
      .sort();

    const getApplied = db.prepare('SELECT name FROM schema_migrations');
    const appliedSet = new Set(getApplied.all().map((row) => row.name));

    const insertMigration = db.prepare('INSERT INTO schema_migrations (name) VALUES (?)');

    for (const file of files) {
      if (!appliedSet.has(file)) {
        const filePath = path.join(migrationsDir, file);
        const sql = fs.readFileSync(filePath, 'utf8');

        const runMigration = db.transaction(() => {
          db.exec(sql);
          insertMigration.run(file);
        });

        runMigration();
        console.log(`Applied migration: ${file}`);
      } else {
        console.log(`Migration already applied: ${file}`);
      }
    }

    console.log('Database migration completed successfully.');
  } finally {
    if (shouldClose) {
      db.close();
    }
  }
}

if (require.main === module) {
  migrateDatabase();
}

module.exports = { migrateDatabase };
