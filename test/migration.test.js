const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openDatabase } = require('../src/data/database');
const { migrateDatabase } = require('../src/data/migrate');
const { seedDatabase } = require('../src/data/seed');

function temporaryDatabase() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'migration-test-'));
  const databasePath = path.join(directory, 'test.db');
  return {
    databasePath,
    cleanup() {
      fs.rmSync(directory, { recursive: true, force: true });
    },
  };
}

test('migration creates registrations table and index on fresh temporary database', () => {
  const temp = temporaryDatabase();
  const db = openDatabase(temp.databasePath);
  seedDatabase(db);
  migrateDatabase(db);

  try {
    // Check registrations table exists
    const tableInfo = db.prepare("PRAGMA table_info(registrations)").all();
    assert.ok(tableInfo.length > 0);
    const columns = tableInfo.map(col => col.name);
    assert.ok(columns.includes('user_id'));
    assert.ok(columns.includes('event_id'));
    assert.ok(columns.includes('created_at'));

    // Check index exists
    const indexes = db.prepare("PRAGMA index_list(registrations)").all();
    assert.ok(indexes.some(idx => idx.name === 'idx_registrations_event_id'));
  } finally {
    db.close();
    temp.cleanup();
  }
});

test('registrations table enforces unique user_id and event_id constraint', () => {
  const temp = temporaryDatabase();
  const db = openDatabase(temp.databasePath);
  seedDatabase(db);
  migrateDatabase(db);

  try {
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const event = db.prepare('SELECT id FROM events LIMIT 1').get();

    db.prepare('INSERT INTO registrations (user_id, event_id) VALUES (?, ?)').run(user.id, event.id);

    assert.throws(() => {
      db.prepare('INSERT INTO registrations (user_id, event_id) VALUES (?, ?)').run(user.id, event.id);
    });
  } finally {
    db.close();
    temp.cleanup();
  }
});

test('foreign key enforcement and cascade deletion work on registrations', () => {
  const temp = temporaryDatabase();
  const db = openDatabase(temp.databasePath);
  seedDatabase(db);
  migrateDatabase(db);

  try {
    const user = db.prepare('SELECT id FROM users LIMIT 1').get();
    const event = db.prepare('SELECT id FROM events LIMIT 1').get();

    // Invalid foreign key should fail
    assert.throws(() => {
      db.prepare('INSERT INTO registrations (user_id, event_id) VALUES (?, ?)').run(99999, event.id);
    });

    // Valid registration
    db.prepare('INSERT INTO registrations (user_id, event_id) VALUES (?, ?)').run(user.id, event.id);
    const countBefore = db.prepare('SELECT COUNT(*) as cnt FROM registrations').get().cnt;
    assert.equal(countBefore, 1);

    // Deleting event should cascade delete registration
    db.prepare('DELETE FROM events WHERE id = ?').run(event.id);
    const countAfter = db.prepare('SELECT COUNT(*) as cnt FROM registrations').get().cnt;
    assert.equal(countAfter, 0);
  } finally {
    db.close();
    temp.cleanup();
  }
});

test('migration preserves existing users and events', () => {
  const temp = temporaryDatabase();
  const db = openDatabase(temp.databasePath);
  seedDatabase(db);
  
  const usersBefore = db.prepare('SELECT * FROM users').all();
  const eventsBefore = db.prepare('SELECT * FROM events').all();

  migrateDatabase(db);

  const usersAfter = db.prepare('SELECT * FROM users').all();
  const eventsAfter = db.prepare('SELECT * FROM events').all();

  assert.deepEqual(usersBefore, usersAfter);
  assert.deepEqual(eventsBefore, eventsAfter);

  db.close();
  temp.cleanup();
});

test('repeated migration execution is safe and idempotent', () => {
  const temp = temporaryDatabase();
  const db = openDatabase(temp.databasePath);
  seedDatabase(db);

  migrateDatabase(db);
  // Run migration second time
  assert.doesNotThrow(() => {
    migrateDatabase(db);
  });

  const migrations = db.prepare('SELECT * FROM schema_migrations').all();
  assert.equal(migrations.length, 1);
  assert.equal(migrations[0].name, '002_create_registrations.sql');

  db.close();
  temp.cleanup();
});
