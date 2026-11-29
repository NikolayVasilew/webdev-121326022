const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Worker } = require('worker_threads');
const { openDatabase } = require('../src/data/database');
const { migrateDatabase } = require('../src/data/migrate');
const { seedDatabase } = require('../src/data/seed');
const eventService = require('../src/services/eventService');

function restoreDatabasePath(oldDbPath) {
  if (oldDbPath === undefined) {
    delete process.env.DATABASE_PATH;
  } else {
    process.env.DATABASE_PATH = oldDbPath;
  }
}

function temporaryDatabase() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'service-test-'));
  const databasePath = path.join(directory, 'test.db');
  const db = openDatabase(databasePath);
  migrateDatabase(db);
  seedDatabase(db);
  db.close();
  return {
    databasePath,
    cleanup() {
      fs.rmSync(directory, { recursive: true, force: true });
    },
  };
}

test('AC-21 Successful event registration creates registration and reduces available places', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const user = db.prepare('SELECT id FROM users WHERE role = ? LIMIT 1').get('user');
    const event = db.prepare('SELECT id FROM events WHERE published = 1 LIMIT 1').get();

    const placesBefore = eventService.getAvailablePlaces(event.id);
    const result = eventService.registerForEvent(user.id, event.id);
    assert.ok(result.registrationId);

    const placesAfter = eventService.getAvailablePlaces(event.id);
    assert.equal(placesAfter, placesBefore - 1);

    const regs = eventService.listUserRegistrations(user.id);
    assert.equal(regs.length, 1);
    assert.equal(regs[0].event_id, event.id);
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test('AC-22 Registration for a full event is refused with EVENT_FULL error code', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const event = db.prepare('SELECT id FROM events WHERE published = 1 LIMIT 1').get();
    db.prepare('UPDATE events SET max_capacity = 1 WHERE id = ?').run(event.id);

    const user1 = db.prepare('SELECT id FROM users WHERE email = ?').get('student@example.com');
    const user2 = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@example.com');

    eventService.registerForEvent(user1.id, event.id);

    assert.throws(() => {
      eventService.registerForEvent(user2.id, event.id);
    }, (err) => {
      assert.equal(err.code, 'EVENT_FULL');
      return true;
    });
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test('AC-23 Duplicate registration for the same event is refused with ALREADY_REGISTERED error code', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const user = db.prepare('SELECT id FROM users WHERE role = ? LIMIT 1').get('user');
    const event = db.prepare('SELECT id FROM events WHERE published = 1 LIMIT 1').get();

    eventService.registerForEvent(user.id, event.id);

    assert.throws(() => {
      eventService.registerForEvent(user.id, event.id);
    }, (err) => {
      assert.equal(err.code, 'ALREADY_REGISTERED');
      return true;
    });
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test('AC-24 Successful cancellation by registration owner restores available capacity', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const user = db.prepare('SELECT id FROM users WHERE role = ? LIMIT 1').get('user');
    const event = db.prepare('SELECT id FROM events WHERE published = 1 LIMIT 1').get();

    const placesBefore = eventService.getAvailablePlaces(event.id);
    const { registrationId } = eventService.registerForEvent(user.id, event.id);
    assert.equal(eventService.getAvailablePlaces(event.id), placesBefore - 1);

    eventService.cancelRegistration(user.id, registrationId);
    assert.equal(eventService.getAvailablePlaces(event.id), placesBefore);
    assert.equal(eventService.listUserRegistrations(user.id).length, 0);
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test('AC-25 Cancellation of another member registration is refused with FORBIDDEN error code', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const user1 = db.prepare('SELECT id FROM users WHERE email = ?').get('student@example.com');
    const user2 = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@example.com');
    const event = db.prepare('SELECT id FROM events WHERE published = 1 LIMIT 1').get();

    const { registrationId } = eventService.registerForEvent(user1.id, event.id);

    assert.throws(() => {
      eventService.cancelRegistration(user2.id, registrationId);
    }, (err) => {
      assert.equal(err.code, 'FORBIDDEN');
      return true;
    });
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test('AC-27 Request for nonexistent event or registration throws EVENT_NOT_FOUND or REGISTRATION_NOT_FOUND', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const user = db.prepare('SELECT id FROM users WHERE role = ? LIMIT 1').get('user');

    assert.throws(() => {
      eventService.registerForEvent(user.id, 99999);
    }, (err) => {
      assert.equal(err.code, 'EVENT_NOT_FOUND');
      return true;
    });

    assert.throws(() => {
      eventService.cancelRegistration(user.id, 99999);
    }, (err) => {
      assert.equal(err.code, 'REGISTRATION_NOT_FOUND');
      return true;
    });
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test('AC-29 Registration for unpublished events is refused with EVENT_UNAVAILABLE', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const user = db.prepare('SELECT id FROM users WHERE role = ? LIMIT 1').get('user');
    const event = db.prepare('SELECT id FROM events LIMIT 1').get();

    db.prepare('UPDATE events SET published = 0 WHERE id = ?').run(event.id);

    assert.throws(() => {
      eventService.registerForEvent(user.id, event.id);
    }, (err) => {
      assert.equal(err.code, 'EVENT_UNAVAILABLE');
      return true;
    });
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test('AC-29 Registration for cancelled events is refused with EVENT_UNAVAILABLE', () => {
  const temp = temporaryDatabase();
  const oldDbPath = process.env.DATABASE_PATH;
  process.env.DATABASE_PATH = temp.databasePath;
  const db = openDatabase(temp.databasePath);

  try {
    const user = db.prepare('SELECT id FROM users WHERE role = ? LIMIT 1').get('user');
    const event = db.prepare('SELECT id FROM events LIMIT 1').get();

    db.prepare('UPDATE events SET cancelled = 1 WHERE id = ?').run(event.id);

    assert.throws(() => {
      eventService.registerForEvent(user.id, event.id);
    }, (err) => {
      assert.equal(err.code, 'EVENT_UNAVAILABLE');
      return true;
    });
  } finally {
    db.close();
    restoreDatabasePath(oldDbPath);
    temp.cleanup();
  }
});

test(
  'AC-30 Concurrent registration requests cannot exceed capacity',
  { timeout: 20000 },
  async () => {
    const temp = temporaryDatabase();
    const workers = [];

    try {
      const db = openDatabase(temp.databasePath);

      let event;
      let user1;
      let user2;

      try {
        event = db.prepare(`
          SELECT id
          FROM events
          WHERE published = 1 AND cancelled = 0
          LIMIT 1
        `).get();

        db.prepare(`
          UPDATE events
          SET max_capacity = 1
          WHERE id = ?
        `).run(event.id);

        const insertUser = db.prepare(`
          INSERT INTO users
            (name, email, password_hash, role)
          VALUES (?, ?, ?, ?)
          RETURNING id
        `);

        user1 = insertUser.get(
          'User 1',
          'user1@example.com',
          'hash',
          'user'
        );

        user2 = insertUser.get(
          'User 2',
          'user2@example.com',
          'hash',
          'user'
        );
      } finally {
        db.close();
      }

      const sharedBuffer = new SharedArrayBuffer(
        Int32Array.BYTES_PER_ELEMENT * 2
      );

      const barrier = new Int32Array(sharedBuffer);

      function runWorker(userId) {
        return new Promise((resolve, reject) => {
          const worker = new Worker(
            path.join(
              __dirname,
              'concurrency.worker.js'
            ),
            {
              workerData: {
                databasePath: temp.databasePath,
                userId,
                eventId: event.id,
                barrier: sharedBuffer,
              },
            }
          );

          workers.push(worker);

          worker.once('message', resolve);
          worker.once('error', reject);

          worker.once('exit', (code) => {
            if (code !== 0) {
              reject(
                new Error(`Worker exited: ${code}`)
              );
            }
          });
        });
      }

      const resultsPromise = Promise.all([
        runWorker(user1.id),
        runWorker(user2.id),
      ]);

      const startPromise = (async () => {
        const deadline = Date.now() + 10000;

        while (Atomics.load(barrier, 0) < 2) {
          if (Date.now() >= deadline) {
            throw new Error(
              'Workers failed to reach start barrier'
            );
          }

          await new Promise(
            resolve => setTimeout(resolve, 10)
          );
        }

        Atomics.store(barrier, 1, 1);
        Atomics.notify(barrier, 1, 2);
      })();

      const [results] = await Promise.all([
        resultsPromise,
        startPromise,
      ]);

      const successes = results.filter(
        result => result.success
      );

      const failures = results.filter(
        result => !result.success
      );

      assert.equal(successes.length, 1);
      assert.equal(failures.length, 1);
      assert.equal(
        failures[0].code,
        'EVENT_FULL'
      );

      const checkDb = openDatabase(
        temp.databasePath
      );

      try {
        const row = checkDb.prepare(`
          SELECT COUNT(*) AS count
          FROM registrations
          WHERE event_id = ?
        `).get(event.id);

        assert.equal(row.count, 1);
      } finally {
        checkDb.close();
      }
    } finally {
      await Promise.allSettled(
        workers.map(worker => worker.terminate())
      );

      temp.cleanup();
    }
  }
);