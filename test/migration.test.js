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
    const tableInfo = db.prepare("PRAGMA table_info(registrations)").all();
    assert.ok(tableInfo.length > 0);
    const columns = tableInfo.map(col => col.name);
    assert.ok(columns.includes('user_id'));
    assert.ok(columns.includes('event_id'));
    assert.ok(columns.includes('created_at'));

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

    assert.throws(() => {
      db.prepare('INSERT INTO registrations (user_id, event_id) VALUES (?, ?)').run(99999, event.id);
    });

    db.prepare('INSERT INTO registrations (user_id, event_id) VALUES (?, ?)').run(user.id, event.id);
    const countBefore = db.prepare('SELECT COUNT(*) as cnt FROM registrations').get().cnt;
    assert.equal(countBefore, 1);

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
  const eventsBefore = db.prepare('SELECT id, title, description, event_date, event_time, location, max_capacity, published FROM events').all();

  migrateDatabase(db);

  const usersAfter = db.prepare('SELECT * FROM users').all();
  const eventsAfter = db.prepare('SELECT id, title, description, event_date, event_time, location, max_capacity, published FROM events').all();

  assert.deepEqual(usersBefore, usersAfter);
  assert.deepEqual(eventsBefore, eventsAfter);

  db.close();
  temp.cleanup();
});

test('migration 003 adds cancelled column with default 0, supports cancellation, and rejects invalid values', () => {
  const temp = temporaryDatabase();
  const db = openDatabase(temp.databasePath);
  seedDatabase(db);
  migrateDatabase(db);

  try {
    // Check default cancelled = 0
    const events = db.prepare('SELECT id, cancelled FROM events').all();
    assert.ok(events.length > 0);
    for (const ev of events) {
      assert.equal(ev.cancelled, 0);
    }

    // Update to cancelled = 1
    db.prepare('UPDATE events SET cancelled = 1 WHERE id = ?').run(events[0].id);
    const updated = db.prepare('SELECT cancelled FROM events WHERE id = ?').get(events[0].id);
    assert.equal(updated.cancelled, 1);

    // Reject invalid cancelled value (e.g. 2 or 99) due to CHECK constraint
    assert.throws(() => {
      db.prepare('UPDATE events SET cancelled = 2 WHERE id = ?').run(events[0].id);
    });
  } finally {
    db.close();
    temp.cleanup();
  }
});

test('repeated migration execution is safe and idempotent', () => {
  const temp = temporaryDatabase();
  const db = openDatabase(temp.databasePath);
  seedDatabase(db);

  migrateDatabase(db);
  assert.doesNotThrow(() => {
    migrateDatabase(db);
  });

  const migrations = db.prepare('SELECT * FROM schema_migrations').all();
  assert.equal(migrations.length, 2);
  assert.ok(migrations.some(m => m.name === '002_create_registrations.sql'));
  assert.ok(migrations.some(m => m.name === '003_add_event_cancelled.sql'));

  db.close();
  temp.cleanup();
});
