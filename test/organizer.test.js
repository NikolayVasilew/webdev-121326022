process.env.SESSION_SECRET = 'eventhub-test-only-secret';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bcrypt = require('bcryptjs');

const tempDir = fs.mkdtempSync(
  path.join(os.tmpdir(), 'eventhub-organizer-test-')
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
let adminCookie;
let secondAdminCookie;
let studentCookie;
let adminId;

const endpoint = '/api/organizer/events';

const validEvent = {
  title: 'Programming Workshop',
  description: 'A practical programming workshop.',
  event_date: '2027-12-20',
  event_time: '18:00',
  location: 'University Lab 101',
  max_capacity: 20,
  published: 1,
};

function withDatabase(callback) {
  const db = openDatabase(databasePath);

  try {
    return callback(db);
  } finally {
    db.close();
  }
}

function findEvent(id) {
  return withDatabase((db) => {
    return db.prepare(`
      SELECT * FROM events WHERE id = ?
    `).get(id);
  });
}

function eventCount() {
  return withDatabase((db) => {
    return db.prepare(`
      SELECT COUNT(*) AS count FROM events
    `).get().count;
  });
}

async function request(
  method,
  url,
  cookie,
  body
) {
  const headers = {};

  if (cookie) {
    headers.Cookie = cookie;
  }

  const options = {
    method,
    headers,
  };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  return fetch(`${baseUrl}${url}`, options);
}

async function login(email, password) {
  const response = await request(
    'POST',
    '/api/login',
    null,
    { email, password }
  );

  assert.equal(response.status, 200);

  const cookie = response.headers.get('set-cookie');

  assert.ok(cookie);

  return cookie.split(';')[0];
}

async function createEvent(
  cookie = adminCookie,
  data = validEvent
) {
  const response = await request(
    'POST',
    endpoint,
    cookie,
    data
  );

  assert.equal(response.status, 201);

  const result = await response.json();

  assert.ok(result.event.id);

  return result.event;
}

test.before(async () => {
  withDatabase((db) => {
    migrateDatabase(db);
    seedDatabase(db);

    adminId = db.prepare(`
      SELECT id FROM users WHERE email = ?
    `).get('admin@example.com').id;

    db.prepare(`
      INSERT INTO users
        (name, email, password_hash, role)
      VALUES (?, ?, ?, ?)
    `).run(
      'Second Organizer',
      'organizer2@example.com',
      bcrypt.hashSync('password123', 10),
      'admin'
    );
  });

  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', () => {
      baseUrl =
        `http://127.0.0.1:${server.address().port}`;

      resolve();
    });

    server.once('error', reject);
  });

  adminCookie = await login(
    'admin@example.com',
    'admin123'
  );

  secondAdminCookie = await login(
    'organizer2@example.com',
    'password123'
  );

  studentCookie = await login(
    'student@example.com',
    'password123'
  );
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

// Migration 004

test(
  'Migration 004 adds organizer ownership and enforces foreign keys',
  () => {
    withDatabase((db) => {
      const columns = db.prepare(`
        PRAGMA table_info(events)
      `).all();

      assert.ok(
        columns.some(
          (column) => column.name === 'organizer_id'
        )
      );

      const indexes = db.prepare(`
        PRAGMA index_list(events)
      `).all();

      assert.ok(
        indexes.some(
          (index) =>
            index.name === 'idx_events_organizer_id'
        )
      );

      const event = db.prepare(`
        SELECT id FROM events
        WHERE organizer_id IS NULL
        LIMIT 1
      `).get();

      assert.ok(event);

      assert.throws(
        () => {
          db.prepare(`
            UPDATE events
            SET organizer_id = ?
            WHERE id = ?
          `).run(999999, event.id);
        },
        {
          code: 'SQLITE_CONSTRAINT_FOREIGNKEY',
        }
      );
    });
  }
);

// AC-8

test(
  'AC-8 Organizer creates an event and members can see it',
  async () => {
    const before = eventCount();

    const event = await createEvent();

    assert.equal(event.title, validEvent.title);
    assert.equal(event.organizer_id, adminId);
    assert.equal(event.cancelled, 0);
    assert.equal(eventCount(), before + 1);

    const stored = findEvent(event.id);

    assert.equal(stored.title, validEvent.title);
    assert.equal(stored.organizer_id, adminId);

    const response = await request(
      'GET',
      '/api/events',
      studentCookie
    );

    assert.equal(response.status, 200);

    const data = await response.json();

    assert.ok(
      data.events.some(
        (item) => item.id === event.id
      )
    );
  }
);

// AC-9

test(
  'AC-9 Organizer updates their own event',
  async () => {
    const event = await createEvent();

    const updatedEvent = {
      ...validEvent,
      title: 'Updated Programming Workshop',
      location: 'University Lab 202',
      max_capacity: 25,
    };

    const response = await request(
      'PUT',
      `${endpoint}/${event.id}`,
      adminCookie,
      updatedEvent
    );

    assert.equal(response.status, 200);

    const data = await response.json();

    assert.equal(
      data.event.title,
      updatedEvent.title
    );

    const stored = findEvent(event.id);

    assert.equal(stored.title, updatedEvent.title);
    assert.equal(stored.location, updatedEvent.location);
    assert.equal(stored.max_capacity, 25);
    assert.equal(stored.organizer_id, adminId);
  }
);

// AC-10

test(
  'AC-10 Regular member cannot create an organizer event',
  async () => {
    const before = eventCount();

    const response = await request(
      'POST',
      endpoint,
      studentCookie,
      validEvent
    );

    assert.equal(response.status, 403);
    assert.equal(eventCount(), before);
  }
);

// AC-11

test(
  'AC-11 Organizer cancels an event and members cannot register',
  async () => {
    const event = await createEvent();

    const response = await request(
      'DELETE',
      `${endpoint}/${event.id}`,
      adminCookie
    );

    assert.equal(response.status, 200);

    const data = await response.json();

    assert.equal(data.event.cancelled, 1);
    assert.equal(findEvent(event.id).cancelled, 1);

    const registration = await request(
      'POST',
      `/api/events/${event.id}/registrations`,
      studentCookie
    );

    assert.equal(registration.status, 409);

    const error = await registration.json();

    assert.equal(error.code, 'EVENT_UNAVAILABLE');

    const count = withDatabase((db) => {
      return db.prepare(`
        SELECT COUNT(*) AS count
        FROM registrations
        WHERE event_id = ?
      `).get(event.id).count;
    });

    assert.equal(count, 0);

    const listResponse = await request(
      'GET',
      '/api/events',
      studentCookie
    );

    assert.equal(listResponse.status, 200);

    const list = await listResponse.json();

    assert.ok(
      !list.events.some(
        (item) => item.id === event.id
      )
    );
  }
);

// Authentication

test(
  'Unauthenticated organizer requests return 401',
  async () => {
    const before = eventCount();

    const response = await request(
      'POST',
      endpoint,
      null,
      validEvent
    );

    assert.equal(response.status, 401);

    const list = await request(
      'GET',
      endpoint
    );

    assert.equal(list.status, 401);
    assert.equal(eventCount(), before);
  }
);

// Ownership

test(
  'Another organizer cannot edit an event they do not own',
  async () => {
    const event = await createEvent();

    const response = await request(
      'PUT',
      `${endpoint}/${event.id}`,
      secondAdminCookie,
      {
        ...validEvent,
        title: 'Unauthorized modification',
      }
    );

    assert.equal(response.status, 403);

    const data = await response.json();

    assert.equal(data.code, 'FORBIDDEN');

    assert.equal(
      findEvent(event.id).title,
      validEvent.title
    );
  }
);

test(
  'Another organizer cannot cancel an event they do not own',
  async () => {
    const event = await createEvent();

    const response = await request(
      'DELETE',
      `${endpoint}/${event.id}`,
      secondAdminCookie
    );

    assert.equal(response.status, 403);

    const data = await response.json();

    assert.equal(data.code, 'FORBIDDEN');
    assert.equal(findEvent(event.id).cancelled, 0);
  }
);

test(
  'Organizer list contains only owned events',
  async () => {
    const first = await createEvent(adminCookie);

    const second = await createEvent(
      secondAdminCookie
    );

    const response = await request(
      'GET',
      endpoint,
      adminCookie
    );

    assert.equal(response.status, 200);

    const data = await response.json();

    assert.ok(
      data.events.some(
        (event) => event.id === first.id
      )
    );

    assert.ok(
      !data.events.some(
        (event) => event.id === second.id
      )
    );

    assert.ok(
      data.events.every(
        (event) => event.organizer_id === adminId
      )
    );
  }
);

// Validation

test(
  'Organizer cannot create an event with invalid capacity',
  async () => {
    const before = eventCount();

    const response = await request(
      'POST',
      endpoint,
      adminCookie,
      {
        ...validEvent,
        max_capacity: 0,
      }
    );

    assert.equal(response.status, 422);

    const data = await response.json();

    assert.equal(data.code, 'INVALID_EVENT');
    assert.equal(eventCount(), before);
  }
);

test(
  'Organizer cannot create an event with an invalid date',
  async () => {
    const before = eventCount();

    const response = await request(
      'POST',
      endpoint,
      adminCookie,
      {
        ...validEvent,
        event_date: '2027-02-30',
      }
    );

    assert.equal(response.status, 422);
    assert.equal(eventCount(), before);
  }
);

test(
  'Organizer receives 404 for a nonexistent event',
  async () => {
    const response = await request(
      'PUT',
      `${endpoint}/999999`,
      adminCookie,
      validEvent
    );

    assert.equal(response.status, 404);

    const data = await response.json();

    assert.equal(data.code, 'EVENT_NOT_FOUND');
  }
);

test(
  'Organizer receives 422 for an invalid event ID',
  async () => {
    const response = await request(
      'DELETE',
      `${endpoint}/abc`,
      adminCookie
    );

    assert.equal(response.status, 422);

    const data = await response.json();

    assert.equal(data.code, 'INVALID_ID');
  }
);

// Capacity protection

test(
  'Organizer cannot reduce capacity below existing registrations',
  async () => {
    const event = await createEvent();

    const first = await request(
      'POST',
      `/api/events/${event.id}/registrations`,
      studentCookie
    );

    assert.equal(first.status, 201);

    const second = await request(
      'POST',
      `/api/events/${event.id}/registrations`,
      secondAdminCookie
    );

    assert.equal(second.status, 201);

    const response = await request(
      'PUT',
      `${endpoint}/${event.id}`,
      adminCookie,
      {
        ...validEvent,
        max_capacity: 1,
      }
    );

    assert.equal(response.status, 409);

    const data = await response.json();

    assert.equal(data.code, 'CAPACITY_TOO_LOW');

    assert.equal(
      findEvent(event.id).max_capacity,
      validEvent.max_capacity
    );
  }
);

test(
  'Cancelled events cannot be edited',
  async () => {
    const event = await createEvent();

    const cancellation = await request(
      'DELETE',
      `${endpoint}/${event.id}`,
      adminCookie
    );

    assert.equal(cancellation.status, 200);

    const response = await request(
      'PUT',
      `${endpoint}/${event.id}`,
      adminCookie,
      {
        ...validEvent,
        title: 'Modified cancelled event',
      }
    );

    assert.equal(response.status, 409);

    const data = await response.json();

    assert.equal(data.code, 'EVENT_UNAVAILABLE');
    assert.equal(findEvent(event.id).cancelled, 1);
    assert.equal(findEvent(event.id).title, validEvent.title);
  }
);

test(
  'Logged-out organizer cannot reuse their previous session',
  async () => {
    const cookie = await login(
      'admin@example.com',
      'admin123'
    );

    const logout = await request(
      'POST',
      '/api/logout',
      cookie
    );

    assert.equal(logout.status, 200);

    const before = eventCount();

    const response = await request(
      'POST',
      endpoint,
      cookie,
      validEvent
    );

    assert.equal(response.status, 401);
    assert.equal(eventCount(), before);
  }
);

// Organizer UI integration tests

test(
  'Organizer page redirects unauthenticated visitors to login',
  async () => {
    const response = await fetch(
      `${baseUrl}/organizer/events`,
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
  'AC-10 Regular member cannot access organizer dashboard',
  async () => {
    const response = await fetch(
      `${baseUrl}/organizer/events`,
      {
        headers: {
          Cookie: studentCookie,
        },
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 403);
  }
);

test(
  'Authenticated organizer can access the organizer dashboard',
  async () => {
    const response = await fetch(
      `${baseUrl}/organizer/events`,
      {
        headers: {
          Cookie: adminCookie,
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

    assert.match(html, /Organizer Dashboard/i);
    assert.match(html, /Create Event/i);
    assert.match(html, /My Events/i);

    assert.ok(
      html.includes('/api/organizer/events')
    );
  }
);

test(
  'Second organizer can access the organizer dashboard',
  async () => {
    const response = await fetch(
      `${baseUrl}/organizer/events`,
      {
        headers: {
          Cookie: secondAdminCookie,
        },
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 200);
  }
);

test(
  'Direct organizer HTML access cannot bypass authentication',
  async () => {
    const response = await fetch(
      `${baseUrl}/organizer-events.html`,
      {
        redirect: 'manual',
      }
    );

    assert.equal(response.status, 404);
  }
);

test(
  'AC-8 AC-9 Organizer can publish a draft event',
  async () => {
    const draft = await createEvent(
      adminCookie,
      {
        ...validEvent,
        title: 'Draft publication test',
        published: 0,
      }
    );

    assert.equal(draft.published, 0);

    const before = await request(
      'GET',
      '/api/events',
      studentCookie
    );

    assert.equal(before.status, 200);

    const beforeData = await before.json();

    assert.ok(
      !beforeData.events.some(
        event => event.id === draft.id
      )
    );

    const publication = await request(
      'PUT',
      `${endpoint}/${draft.id}`,
      adminCookie,
      {
        ...validEvent,
        title: draft.title,
        published: 1,
      }
    );

    assert.equal(publication.status, 200);

    const updated = await publication.json();

    assert.equal(updated.event.published, 1);
    assert.equal(findEvent(draft.id).published, 1);

    const after = await request(
      'GET',
      '/api/events',
      studentCookie
    );

    assert.equal(after.status, 200);

    const afterData = await after.json();

    assert.ok(
      afterData.events.some(
        event => event.id === draft.id
      )
    );
  }
);