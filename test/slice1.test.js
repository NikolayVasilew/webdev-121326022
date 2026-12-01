process.env.SESSION_SECRET = 'eventhub-test-only-secret';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

// Configure an isolated temporary database.
const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-test-')
);

const databasePath = path.join(tempDir, 'test.db');
const oldDbPath = process.env.DATABASE_PATH;

process.env.DATABASE_PATH = databasePath;

const { openDatabase } = require('../src/data/database');
const { migrateDatabase } = require('../src/data/migrate');
const { seedDatabase } = require('../src/data/seed');
const { app } = require('../src/server');

// Setup test database.
const db = openDatabase(databasePath);

try {
  migrateDatabase(db);
  seedDatabase(db);
} finally {
  db.close();
}

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  try {
    if (server) {
      await new Promise((resolve) => {
        server.close(resolve);
      });
    }
  } finally {
    if (oldDbPath === undefined) {
      delete process.env.DATABASE_PATH;
    } else {
      process.env.DATABASE_PATH = oldDbPath;
    }

    fs.rmSync(tempDir, {
      recursive: true,
      force: true,
    });
  }
});

test(
  'AC-16 A visitor who opens /events without signing in is redirected to /login',
  async () => {
    const res = await fetch(`${baseUrl}/events`, {
      redirect: 'manual',
    });

    assert.equal(res.status, 302);

    assert.equal(
      new URL(res.headers.get('location'), baseUrl).pathname,
      '/login'
    );
  }
);

test(
  'AC-19 A visitor who requests /api/events without a session receives HTTP 401 and no event data',
  async () => {
    const res = await fetch(`${baseUrl}/api/events`);

    assert.equal(res.status, 401);

    const data = await res.json();

    assert.ok(data.error);
  }
);

test('AC-1 AC-3 AC-17 valid credentials allow sign-in and display three seeded events', async () => {
    const loginRes = await fetch(`${baseUrl}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'student@example.com',
        password: 'password123',
      }),
      redirect: 'manual',
    });

    assert.equal(loginRes.status, 200);

    const loginData = await loginRes.json();

    assert.equal(loginData.success, true);

    assert.equal(
      loginData.user.email,
      'student@example.com'
    );

    const cookie = loginRes.headers.get('set-cookie');

    assert.ok(cookie);

    const eventsRes = await fetch(`${baseUrl}/api/events`, {
      headers: {
        Cookie: cookie,
      },
    });

    assert.equal(eventsRes.status, 200);

    const eventsData = await eventsRes.json();

    assert.equal(eventsData.events.length, 3);

    assert.equal(
      eventsData.events[0].title,
      'Winter Coding Meetup'
    );

    assert.ok(eventsData.events[0].event_date);
    assert.ok(eventsData.events[0].location);
    assert.ok(eventsData.events[0].max_capacity);
  }
);

test(
  'AC-2 A user who enters an incorrect password sees an error and receives no authenticated session',
  async () => {
    const res = await fetch(`${baseUrl}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'student@example.com',
        password: 'wrongpassword',
      }),
    });

    assert.equal(res.status, 401);

    const data = await res.json();

    assert.ok(data.error);
  }
);

test(
  'AC-18 Deleting one seeded event from database and reloading events removes that event',
  async () => {
    const loginRes = await fetch(`${baseUrl}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'student@example.com',
        password: 'password123',
      }),
    });

    assert.equal(loginRes.status, 200);

    const cookie = loginRes.headers.get('set-cookie');

    assert.ok(cookie);

    const dbConn = openDatabase(databasePath);

    let event;

    try {
      event = dbConn.prepare(`
        SELECT id FROM events LIMIT 1
      `).get();

      assert.ok(event);

      dbConn.prepare(`
        DELETE FROM events WHERE id = ?
      `).run(event.id);
    } finally {
      dbConn.close();
    }

    const eventsRes = await fetch(`${baseUrl}/api/events`, {
      headers: {
        Cookie: cookie,
      },
    });

    assert.equal(eventsRes.status, 200);

    const data = await eventsRes.json();

    assert.equal(data.events.length, 2);

    assert.equal(
      data.events.every((e) => e.id !== event.id),
      true
    );
  }
);

test(
  'AC-20 A member who signs out is redirected to /login and cannot reopen the protected events page',
  async () => {
    const loginRes = await fetch(`${baseUrl}/api/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'student@example.com',
        password: 'password123',
      }),
    });

    assert.equal(loginRes.status, 200);

    const cookie = loginRes.headers.get('set-cookie');

    assert.ok(cookie);

    const logoutRes = await fetch(`${baseUrl}/api/logout`, {
      method: 'POST',
      headers: {
        Cookie: cookie,
      },
    });

    assert.equal(logoutRes.status, 200);

    const eventsRes = await fetch(`${baseUrl}/events`, {
      headers: {
        Cookie: cookie,
      },
      redirect: 'manual',
    });

    assert.equal(eventsRes.status, 302);

    assert.equal(
      new URL(
        eventsRes.headers.get('location'),
        baseUrl
      ).pathname,
      '/login'
    );
  }
);