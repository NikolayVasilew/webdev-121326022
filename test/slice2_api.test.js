process.env.SESSION_SECRET = 'eventhub-test-only-secret';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bcrypt = require('bcryptjs');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-api-test-')
);

const databasePath = path.join(tempDir, 'test.db');
const oldDbPath = process.env.DATABASE_PATH;

process.env.DATABASE_PATH = databasePath;

const { openDatabase } = require('../src/data/database');
const { migrateDatabase } = require('../src/data/migrate');
const { seedDatabase } = require('../src/data/seed');
const { app } = require('../src/server');

let server;
let baseUrl;
let eventId;
let studentId;
let secondUserId;
let studentCookie;
let secondUserCookie;

function withDatabase(callback) {
  const db = openDatabase(databasePath);

  try {
    return callback(db);
  } finally {
    db.close();
  }
}

async function login(email, password) {
  const response = await fetch(`${baseUrl}/api/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  assert.equal(response.status, 200);

  const cookie = response.headers.get('set-cookie');

  assert.ok(cookie);

  return cookie.split(';')[0];
}

function register(id, cookie, body) {
  const headers = {};

  if (cookie) {
    headers.Cookie = cookie;
  }

  const options = {
    method: 'POST',
    headers,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  return fetch(
    `${baseUrl}/api/events/${id}/registrations`,
    options
  );
}

function cancel(id, cookie) {
  const headers = {};

  if (cookie) {
    headers.Cookie = cookie;
  }

  return fetch(
    `${baseUrl}/api/registrations/${id}`,
    {
      method: 'DELETE',
      headers,
    }
  );
}

function myRegistrations(cookie) {
  const headers = {};

  if (cookie) {
    headers.Cookie = cookie;
  }

  return fetch(
    `${baseUrl}/api/my-registrations`,
    { headers }
  );
}

function registrationCount() {
  return withDatabase((db) => {
    return db.prepare(`
      SELECT COUNT(*) AS count
      FROM registrations
      WHERE event_id = ?
    `).get(eventId).count;
  });
}

test.before(async () => {
  withDatabase((db) => {
    migrateDatabase(db);
    seedDatabase(db);

    const event = db.prepare(`
      SELECT id
      FROM events
      WHERE published = 1 AND cancelled = 0
      LIMIT 1
    `).get();

    assert.ok(event);

    eventId = event.id;

    studentId = db.prepare(`
      SELECT id
      FROM users
      WHERE email = ?
    `).get('student@example.com').id;

    const result = db.prepare(`
      INSERT INTO users
        (name, email, password_hash, role)
      VALUES (?, ?, ?, ?)
    `).run(
      'Second Member',
      'second-member@example.com',
      bcrypt.hashSync('password123', 10),
      'user'
    );

    secondUserId = Number(result.lastInsertRowid);
  });

  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl =
        `http://127.0.0.1:${server.address().port}`;

      resolve();
    });

    server.once('error', reject);
  });

  studentCookie = await login(
    'student@example.com',
    'password123'
  );

  secondUserCookie = await login(
    'second-member@example.com',
    'password123'
  );
});

test.beforeEach(() => {
  withDatabase((db) => {
    db.prepare(`
      DELETE FROM registrations
    `).run();

    db.prepare(`
      UPDATE events
      SET max_capacity = 2,
          published = 1,
          cancelled = 0
      WHERE id = ?
    `).run(eventId);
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
  'AC-4 AC-21 POST creates a registration and returns 201',
  async () => {
    const response = await register(
      eventId,
      studentCookie
    );

    assert.equal(response.status, 201);

    const data = await response.json();

    assert.equal(data.success, true);
    assert.ok(data.registration.registrationId);
    assert.equal(data.registration.userId, studentId);
    assert.equal(data.registration.eventId, eventId);
    assert.equal(data.registration.availablePlaces, 1);
    assert.equal(registrationCount(), 1);
  }
);

test(
  'AC-5 AC-22 POST refuses a full event with HTTP 409',
  async () => {
    withDatabase((db) => {
      db.prepare(`
        UPDATE events
        SET max_capacity = 1
        WHERE id = ?
      `).run(eventId);
    });

    const first = await register(
      eventId,
      studentCookie
    );

    assert.equal(first.status, 201);

    const second = await register(
      eventId,
      secondUserCookie
    );

    assert.equal(second.status, 409);

    const data = await second.json();

    assert.equal(data.code, 'EVENT_FULL');
    assert.equal(data.error, 'This event is full');
    assert.equal(registrationCount(), 1);
  }
);

test(
  'AC-6 AC-23 POST refuses duplicate registration',
  async () => {
    const first = await register(
      eventId,
      studentCookie
    );

    assert.equal(first.status, 201);

    const duplicate = await register(
      eventId,
      studentCookie
    );

    assert.equal(duplicate.status, 409);

    const data = await duplicate.json();

    assert.equal(data.code, 'ALREADY_REGISTERED');
    assert.equal(registrationCount(), 1);
  }
);

test(
  'AC-7 AC-24 DELETE allows owner cancellation',
  async () => {
    const created = await register(
      eventId,
      studentCookie
    );

    assert.equal(created.status, 201);

    const data = await created.json();

    const response = await cancel(
      data.registration.registrationId,
      studentCookie
    );

    assert.equal(response.status, 204);
    assert.equal(await response.text(), '');
    assert.equal(registrationCount(), 0);

    const list = await myRegistrations(studentCookie);

    assert.equal(list.status, 200);

    const registrations = await list.json();

    assert.equal(
      registrations.registrations.length,
      0
    );
  }
);

test(
  'AC-25 DELETE refuses cancellation by another member',
  async () => {
    const created = await register(
      eventId,
      studentCookie
    );

    assert.equal(created.status, 201);

    const data = await created.json();

    const response = await cancel(
      data.registration.registrationId,
      secondUserCookie
    );

    assert.equal(response.status, 403);

    const error = await response.json();

    assert.equal(error.code, 'FORBIDDEN');
    assert.equal(registrationCount(), 1);
  }
);

test(
  'AC-26 POST without authentication returns 401',
  async () => {
    const response = await register(eventId);

    assert.equal(response.status, 401);
    assert.equal(registrationCount(), 0);
  }
);

test(
  'AC-26 DELETE without authentication returns 401',
  async () => {
    const created = await register(
      eventId,
      studentCookie
    );

    assert.equal(created.status, 201);

    const data = await created.json();

    const response = await cancel(
      data.registration.registrationId
    );

    assert.equal(response.status, 401);
    assert.equal(registrationCount(), 1);
  }
);

test(
  'AC-26 GET my registrations without authentication returns 401',
  async () => {
    const response = await myRegistrations();

    assert.equal(response.status, 401);
  }
);

test(
  'AC-27 POST nonexistent event returns 404',
  async () => {
    const response = await register(
      999999,
      studentCookie
    );

    assert.equal(response.status, 404);

    const data = await response.json();

    assert.equal(data.code, 'EVENT_NOT_FOUND');
    assert.equal(registrationCount(), 0);
  }
);

test(
  'AC-27 DELETE nonexistent registration returns 404',
  async () => {
    const response = await cancel(
      999999,
      studentCookie
    );

    assert.equal(response.status, 404);

    const data = await response.json();

    assert.equal(
      data.code,
      'REGISTRATION_NOT_FOUND'
    );
  }
);

test(
  'AC-28 POST and DELETE refuse invalid IDs with 422',
  async () => {
    for (const id of [
      'abc',
      '0',
      '-1',
      '1.5',
      '9007199254740992',
    ]) {
      const postResponse = await register(
        id,
        studentCookie
      );

      assert.equal(postResponse.status, 422);

      const postError = await postResponse.json();

      assert.equal(postError.code, 'INVALID_ID');

      const deleteResponse = await cancel(
        id,
        studentCookie
      );

      assert.equal(deleteResponse.status, 422);

      const deleteError = await deleteResponse.json();

      assert.equal(deleteError.code, 'INVALID_ID');
    }

    assert.equal(registrationCount(), 0);
  }
);

test(
  'AC-28 POST refuses a forged user ID',
  async () => {
    const response = await register(
      eventId,
      studentCookie,
      {
        userId: secondUserId,
      }
    );

    assert.equal(response.status, 422);

    const data = await response.json();

    assert.equal(data.code, 'INVALID_BODY');
    assert.equal(registrationCount(), 0);
  }
);

test(
  'AC-29 POST refuses an unpublished event',
  async () => {
    withDatabase((db) => {
      db.prepare(`
        UPDATE events
        SET published = 0
        WHERE id = ?
      `).run(eventId);
    });

    const response = await register(
      eventId,
      studentCookie
    );

    assert.equal(response.status, 409);

    const data = await response.json();

    assert.equal(data.code, 'EVENT_UNAVAILABLE');
    assert.equal(registrationCount(), 0);
  }
);

test(
  'AC-29 POST refuses a cancelled event',
  async () => {
    withDatabase((db) => {
      db.prepare(`
        UPDATE events
        SET cancelled = 1
        WHERE id = ?
      `).run(eventId);
    });

    const response = await register(
      eventId,
      studentCookie
    );

    assert.equal(response.status, 409);

    const data = await response.json();

    assert.equal(data.code, 'EVENT_UNAVAILABLE');
    assert.equal(registrationCount(), 0);
  }
);

test(
  'GET my registrations returns only the current member records',
  async () => {
    const first = await register(
      eventId,
      studentCookie
    );

    const second = await register(
      eventId,
      secondUserCookie
    );

    assert.equal(first.status, 201);
    assert.equal(second.status, 201);

    const studentResponse =
      await myRegistrations(studentCookie);

    const secondResponse =
      await myRegistrations(secondUserCookie);

    assert.equal(studentResponse.status, 200);
    assert.equal(secondResponse.status, 200);

    const studentData = await studentResponse.json();
    const secondData = await secondResponse.json();

    assert.equal(
      studentData.registrations.length,
      1
    );

    assert.equal(
      secondData.registrations.length,
      1
    );

    assert.equal(
      studentData.registrations[0].user_id,
      studentId
    );

    assert.equal(
      secondData.registrations[0].user_id,
      secondUserId
    );

    assert.equal(registrationCount(), 2);
  }
);

// ======================================================
// User interface and protected page integration tests
// ======================================================

test(
  'My Registrations page redirects unauthenticated visitors to login',
  async () => {
    const response = await fetch(
      `${baseUrl}/my-registrations`,
      {
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 302);

    assert.equal(
      response.headers.get('location'),
      '/login'
    );
  }
);

test(
  'Authenticated member can open My Registrations page',
  async () => {
    const response = await fetch(
      `${baseUrl}/my-registrations`,
      {
        headers: {
          Cookie: studentCookie,
        },
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 200);

    assert.match(
      response.headers.get('content-type'),
      /text\/html/i
    );

    const html = await response.text();

    assert.match(html, /My Registrations/i);

    assert.ok(
      html.includes('/api/my-registrations')
    );

    assert.ok(
      html.includes('Cancel Registration')
    );
  }
);

test(
  'Direct access to my-registrations.html cannot bypass authentication',
  async () => {
    const response = await fetch(
      `${baseUrl}/my-registrations.html`,
      {
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 404);
  }
);

test(
  'Direct access to events.html cannot bypass authentication',
  async () => {
    const response = await fetch(
      `${baseUrl}/events.html`,
      {
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 404);
  }
);

test(
  'Public CSS stylesheet remains accessible without authentication',
  async () => {
    const response = await fetch(
      `${baseUrl}/css/style.css`,
      {
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 200);

    assert.match(
      response.headers.get('content-type'),
      /text\/css/i
    );

    const css = await response.text();

    assert.ok(css.length > 0);

    assert.ok(
      css.includes('.event-card')
    );
  }
);